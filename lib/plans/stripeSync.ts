import type Stripe from 'stripe';
import type { BillingInterval, PaidPlanKey } from '@/lib/plans/stripePrices';

// How Stripe events change a member's subscriptions row. Pure, so every rule is tested with
// fixture payloads and no network or database (npm run test:billing).

export const GRACE_DAYS = 14;
export const GRACE_REMINDER_DAYS_LEFT = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type SubscriptionRow = {
	plan: string;
	status: string;
	interval: string | null;
	stripesubscriptionid: string | null;
	currentperiodend: Date | null;
	graceuntil: Date | null;
	graceremindedat: Date | null;
	compuntil: Date | null;
	compreason: string | null;
	stripeeventat: Date | null;
};

export type SubscriptionData = Omit<SubscriptionRow, 'plan' | 'status'> & { plan: string; status: string };

// payment_failed and downgraded are emailed to the member after the row is written.
export type Notice = 'payment_failed' | 'grace_reminder' | 'downgraded' | null;

export type Decision = { write: false; reason: string } | { write: true; data: SubscriptionData; notice: Notice };

// The parts of a Stripe subscription event the rules read.
export type SubscriptionSnapshot = {
	subscriptionId: string;
	customerId: string;
	status: Stripe.Subscription.Status;
	priceId: string | null;
	periodEnd: Date | null;
	userdetailsid: number | null; // from the metadata startCheckout sets
	createdAt: Date; // when Stripe created the event
};

export const toSubscriptionSnapshot = (subscription: Stripe.Subscription, eventCreated: number): SubscriptionSnapshot => {
	const item = subscription.items.data[0];
	const metadataId = Number(subscription.metadata?.userdetailsid);
	return {
		subscriptionId: subscription.id,
		customerId: typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id,
		status: subscription.status,
		priceId: item?.price.id ?? null,
		periodEnd: item ? new Date(item.current_period_end * 1000) : null,
		userdetailsid: Number.isInteger(metadataId) && metadataId > 0 ? metadataId : null,
		createdAt: new Date(eventCreated * 1000),
	};
};

// Incomplete means the first payment hasn't gone through yet: nothing to record until it does.
export const mapStripeStatus = (status: Stripe.Subscription.Status): 'active' | 'trialing' | 'past_due' | 'canceled' | null => {
	switch (status) {
		case 'active':
		case 'trialing':
		case 'past_due':
		case 'canceled':
			return status;
		case 'unpaid':
		case 'incomplete_expired':
		case 'paused':
			return 'canceled';
		case 'incomplete':
			return null;
	}
};

const isPaying = (status: string) => status === 'active' || status === 'trialing' || status === 'past_due';

const later = (a: Date | null, b: Date): Date => (a && a > b ? a : b);

const isRunningComp = (row: SubscriptionRow, now: Date) => row.status === 'comp' && row.compuntil !== null && row.compuntil > now;

export const decideSubscriptionEvent = (
	current: SubscriptionRow | null,
	event: SubscriptionSnapshot,
	now: Date,
	lookupPrice: (priceId: string) => { plan: PaidPlanKey; interval: BillingInterval } | undefined,
): Decision => {
	const status = mapStripeStatus(event.status);
	if (!status) return { write: false, reason: 'incomplete' };
	const price = event.priceId ? lookupPrice(event.priceId) : undefined;
	if (!price) return { write: false, reason: 'not a plan price' };

	const startsPaid = status === 'active' || status === 'trialing';
	const sameSubscription = current?.stripesubscriptionid === event.subscriptionId;

	if (current && sameSubscription && current.stripeeventat && event.createdAt < current.stripeeventat) return { write: false, reason: 'stale' };
	// A grant is only ended by a paid subscription starting, never by other billing news.
	if (current && isRunningComp(current, now) && !startsPaid) return { write: false, reason: 'comp' };
	// News about an older subscription doesn't touch the current one.
	if (current?.stripesubscriptionid && !sameSubscription && !startsPaid) return { write: false, reason: 'other subscription' };

	const previousGrace = sameSubscription ? current?.graceuntil ?? null : null;
	const graceuntil = status === 'past_due' ? previousGrace ?? new Date(now.getTime() + GRACE_DAYS * DAY_MS) : startsPaid ? null : previousGrace;

	// Never move the period end backwards for the same subscription.
	const previousPeriodEnd = sameSubscription ? current?.currentperiodend ?? null : null;
	const currentperiodend = event.periodEnd ? later(previousPeriodEnd, event.periodEnd) : previousPeriodEnd;

	let notice: Notice = null;
	if (status === 'past_due' && !previousGrace) notice = 'payment_failed';
	if (status === 'canceled' && current && sameSubscription && isPaying(current.status)) notice = 'downgraded';

	return {
		write: true,
		notice,
		data: {
			plan: price.plan,
			status,
			interval: price.interval,
			stripesubscriptionid: event.subscriptionId,
			currentperiodend,
			graceuntil,
			graceremindedat: status === 'past_due' && previousGrace ? current?.graceremindedat ?? null : null,
			compuntil: startsPaid ? null : current?.compuntil ?? null,
			compreason: startsPaid ? null : current?.compreason ?? null,
			stripeeventat: later(current?.stripeeventat ?? null, event.createdAt),
		},
	};
};

export type InvoiceSnapshot = { subscriptionId: string | null; outcome: 'failed' | 'paid'; createdAt: Date };

export const toInvoiceSnapshot = (invoice: Stripe.Invoice, outcome: 'failed' | 'paid', eventCreated: number): InvoiceSnapshot => {
	const subscription = invoice.parent?.subscription_details?.subscription ?? null;
	return {
		subscriptionId: typeof subscription === 'string' ? subscription : subscription?.id ?? null,
		outcome,
		createdAt: new Date(eventCreated * 1000),
	};
};

// A failed renewal starts the 14-day grace period (once); a paid invoice ends it, and also
// restores a member who was downgraded when their grace ran out.
export const decideInvoiceEvent = (current: SubscriptionRow | null, invoice: InvoiceSnapshot, now: Date): Decision => {
	if (!current || !invoice.subscriptionId || current.stripesubscriptionid !== invoice.subscriptionId) return { write: false, reason: 'not the current subscription' };
	if (current.stripeeventat && invoice.createdAt < current.stripeeventat) return { write: false, reason: 'stale' };
	const stripeeventat = later(current.stripeeventat, invoice.createdAt);

	if (invoice.outcome === 'failed') {
		if (!isPaying(current.status)) return { write: false, reason: 'not paying' };
		return {
			write: true,
			notice: current.graceuntil ? null : 'payment_failed',
			data: { ...current, status: 'past_due', graceuntil: current.graceuntil ?? new Date(now.getTime() + GRACE_DAYS * DAY_MS), stripeeventat },
		};
	}

	const downgradedByGrace = current.status === 'canceled' && current.graceuntil !== null;
	if (current.status !== 'past_due' && !downgradedByGrace) return { write: false, reason: 'nothing owed' };
	return { write: true, notice: null, data: { ...current, status: 'active', graceuntil: null, graceremindedat: null, stripeeventat } };
};

// The daily job for a past_due row: downgrade once grace is over, otherwise remind once with 7 days left.
export const decideGrace = (row: Pick<SubscriptionRow, 'status' | 'graceuntil' | 'graceremindedat'>, now: Date): 'downgrade' | 'remind' | null => {
	if (row.status !== 'past_due' || !row.graceuntil) return null;
	if (row.graceuntil <= now) return 'downgrade';
	if (!row.graceremindedat && row.graceuntil.getTime() - GRACE_REMINDER_DAYS_LEFT * DAY_MS <= now.getTime()) return 'remind';
	return null;
};
