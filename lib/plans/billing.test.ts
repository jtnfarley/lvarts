import assert from 'node:assert/strict';
import { test } from 'node:test';
import Stripe from 'stripe';
import { checkoutSessionUrl, hasLiveStripeSubscription, parseCheckoutChoice, type CheckoutClient } from './checkout';
import { planForPriceId, priceIdFor } from './stripePrices';
import {
	decideGrace,
	decideInvoiceEvent,
	decideSubscriptionEvent,
	mapStripeStatus,
	toInvoiceSnapshot,
	toSubscriptionSnapshot,
	type SubscriptionRow,
	type SubscriptionSnapshot,
} from './stripeSync';

const ENV = {
	STRIPE_PRICE_SUPPORTER_MONTHLY: 'price_sup_m', STRIPE_PRICE_SUPPORTER_YEARLY: 'price_sup_y',
	STRIPE_PRICE_ARTIST_MONTHLY: 'price_art_m', STRIPE_PRICE_ARTIST_YEARLY: 'price_art_y',
	STRIPE_PRICE_VENUE_MONTHLY: 'price_ven_m', STRIPE_PRICE_VENUE_YEARLY: 'price_ven_y',
};
const lookup = (priceId: string) => planForPriceId(priceId, ENV);

const NOW = new Date('2027-03-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(NOW.getTime() + days * DAY);
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

// A Stripe subscription event payload with only the fields the sync reads.
const subscriptionFixture = (fields: { status?: Stripe.Subscription.Status; price?: string; periodEnd?: Date; id?: string; metadata?: Record<string, string> } = {}) =>
	({
		id: fields.id ?? 'sub_1',
		object: 'subscription',
		customer: 'cus_1',
		status: fields.status ?? 'active',
		metadata: fields.metadata ?? { userdetailsid: '42' },
		items: { object: 'list', data: [{ price: { id: fields.price ?? 'price_art_m' }, current_period_end: seconds(fields.periodEnd ?? at(30)) }] },
	}) as unknown as Stripe.Subscription;

const snapshot = (fields: Parameters<typeof subscriptionFixture>[0] = {}, created: Date = NOW): SubscriptionSnapshot =>
	toSubscriptionSnapshot(subscriptionFixture(fields), seconds(created));

const row = (fields: Partial<SubscriptionRow> = {}): SubscriptionRow => ({
	plan: 'artist', status: 'active', interval: 'month', stripesubscriptionid: 'sub_1', currentperiodend: at(30),
	graceuntil: null, graceremindedat: null, compuntil: null, compreason: null, stripeeventat: at(-1), ...fields,
});

const written = (decision: ReturnType<typeof decideSubscriptionEvent>) => {
	assert.ok(decision.write, decision.write ? '' : `skipped: ${decision.reason}`);
	return decision;
};

test('the webhook route refuses a bad signature', async () => {
	process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
	process.env.STRIPE_WEBHOOK_SECRET = 'whsec_right';
	const { POST } = await import('@/app/api/webhooks/stripe/route');
	const { NextRequest } = await import('next/server');
	const body = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.created', created: seconds(NOW), data: { object: subscriptionFixture() } });

	const forged = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: 'whsec_wrong' });
	const response = await POST(new NextRequest('https://example.test/api/webhooks/stripe', { method: 'POST', body, headers: { 'stripe-signature': forged } }));
	assert.equal(response.status, 400);

	const unsigned = await POST(new NextRequest('https://example.test/api/webhooks/stripe', { method: 'POST', body }));
	assert.equal(unsigned.status, 400);
});

test('prices map to plans and intervals both ways', () => {
	assert.deepEqual(lookup('price_ven_y'), { plan: 'venue', interval: 'year' });
	assert.equal(lookup('price_boost'), undefined);
	assert.equal(priceIdFor('supporter', 'month', ENV), 'price_sup_m');
	assert.throws(() => priceIdFor('artist', 'year', {}), /STRIPE_PRICE_ARTIST_YEARLY/);
});

test('Stripe statuses map to subscription statuses', () => {
	assert.equal(mapStripeStatus('active'), 'active');
	assert.equal(mapStripeStatus('trialing'), 'trialing');
	assert.equal(mapStripeStatus('past_due'), 'past_due');
	for (const status of ['canceled', 'unpaid', 'incomplete_expired', 'paused'] as const) assert.equal(mapStripeStatus(status), 'canceled', status);
	assert.equal(mapStripeStatus('incomplete'), null);
});

test('a new subscription creates the row with plan, interval and period end', () => {
	const event = snapshot({ price: 'price_sup_y', periodEnd: at(365) });
	assert.equal(event.userdetailsid, 42);
	assert.equal(event.customerId, 'cus_1');
	const decision = written(decideSubscriptionEvent(null, event, NOW, lookup));
	assert.equal(decision.notice, null);
	assert.deepEqual(
		{ plan: decision.data.plan, status: decision.data.status, interval: decision.data.interval, sub: decision.data.stripesubscriptionid, end: decision.data.currentperiodend },
		{ plan: 'supporter', status: 'active', interval: 'year', sub: 'sub_1', end: at(365) },
	);
});

test('an upgrade in the portal changes the plan', () => {
	const decision = written(decideSubscriptionEvent(row({ plan: 'supporter' }), snapshot({ price: 'price_ven_m' }), NOW, lookup));
	assert.equal(decision.data.plan, 'venue');
});

test('past_due starts 14 days of grace once and emails once', () => {
	const first = written(decideSubscriptionEvent(row(), snapshot({ status: 'past_due' }), NOW, lookup));
	assert.equal(first.data.status, 'past_due');
	assert.deepEqual(first.data.graceuntil, at(14));
	assert.equal(first.notice, 'payment_failed');

	const again = written(decideSubscriptionEvent(row({ status: 'past_due', graceuntil: at(10) }), snapshot({ status: 'past_due' }), NOW, lookup));
	assert.deepEqual(again.data.graceuntil, at(10), 'grace does not restart');
	assert.equal(again.notice, null);

	const recovered = written(decideSubscriptionEvent(row({ status: 'past_due', graceuntil: at(10) }), snapshot(), NOW, lookup));
	assert.equal(recovered.data.status, 'active');
	assert.equal(recovered.data.graceuntil, null);
});

test('a deleted subscription downgrades with an email; nothing else is touched', () => {
	const decision = written(decideSubscriptionEvent(row(), snapshot({ status: 'canceled' }), NOW, lookup));
	assert.equal(decision.data.status, 'canceled');
	assert.equal(decision.notice, 'downgraded');
});

test('incomplete subscriptions and non-plan prices are skipped', () => {
	assert.deepEqual(decideSubscriptionEvent(null, snapshot({ status: 'incomplete' }), NOW, lookup), { write: false, reason: 'incomplete' });
	assert.deepEqual(decideSubscriptionEvent(null, snapshot({ price: 'price_boost' }), NOW, lookup), { write: false, reason: 'not a plan price' });
});

test('an older event arriving late is skipped, and the period end never moves backwards', () => {
	const current = row({ stripeeventat: NOW, currentperiodend: at(30) });
	assert.deepEqual(decideSubscriptionEvent(current, snapshot({ status: 'past_due' }, at(-1)), NOW, lookup), { write: false, reason: 'stale' });

	const newerButShorter = written(decideSubscriptionEvent(current, snapshot({ periodEnd: at(20) }, at(1)), NOW, lookup));
	assert.deepEqual(newerButShorter.data.currentperiodend, at(30));
	assert.deepEqual(newerButShorter.data.stripeeventat, at(1));
});

test('a running grant is never overwritten by billing news, but a paid subscription ends it', () => {
	const comp = row({ status: 'comp', plan: 'artist', interval: null, stripesubscriptionid: null, compuntil: at(60), compreason: 'founding' });
	for (const status of ['canceled', 'past_due'] as const) {
		assert.deepEqual(decideSubscriptionEvent(comp, snapshot({ status }), NOW, lookup), { write: false, reason: 'comp' }, status);
	}
	const paid = written(decideSubscriptionEvent(comp, snapshot({ price: 'price_ven_m' }), NOW, lookup));
	assert.equal(paid.data.status, 'active');
	assert.equal(paid.data.plan, 'venue');
	assert.equal(paid.data.compuntil, null);
	assert.equal(paid.data.compreason, null);

	const expired = row({ ...comp, compuntil: at(-1) });
	assert.ok(decideSubscriptionEvent(expired, snapshot({ status: 'canceled' }), NOW, lookup).write, 'an ended grant is no longer protected');
});

test('news about an older subscription does not touch the current one', () => {
	const current = row({ stripesubscriptionid: 'sub_2' });
	assert.deepEqual(decideSubscriptionEvent(current, snapshot({ status: 'canceled' }), NOW, lookup), { write: false, reason: 'other subscription' });
});

const invoiceFixture = (subscription: string | null) =>
	({ id: 'in_1', object: 'invoice', parent: subscription ? { type: 'subscription_details', subscription_details: { subscription } } : null }) as unknown as Stripe.Invoice;

test('invoice.payment_failed starts grace; invoice.paid ends it and restores a grace downgrade', () => {
	const failed = decideInvoiceEvent(row(), toInvoiceSnapshot(invoiceFixture('sub_1'), 'failed', seconds(NOW)), NOW);
	assert.ok(failed.write);
	assert.equal(failed.data.status, 'past_due');
	assert.deepEqual(failed.data.graceuntil, at(14));
	assert.equal(failed.notice, 'payment_failed');

	const paid = decideInvoiceEvent(row({ status: 'past_due', graceuntil: at(5) }), toInvoiceSnapshot(invoiceFixture('sub_1'), 'paid', seconds(NOW)), NOW);
	assert.ok(paid.write);
	assert.equal(paid.data.status, 'active');
	assert.equal(paid.data.graceuntil, null);

	const restored = decideInvoiceEvent(row({ status: 'canceled', graceuntil: at(-2) }), toInvoiceSnapshot(invoiceFixture('sub_1'), 'paid', seconds(NOW)), NOW);
	assert.ok(restored.write && restored.data.status === 'active');

	assert.deepEqual(decideInvoiceEvent(row(), toInvoiceSnapshot(invoiceFixture('sub_1'), 'paid', seconds(NOW)), NOW), { write: false, reason: 'nothing owed' });
	assert.deepEqual(decideInvoiceEvent(row(), toInvoiceSnapshot(invoiceFixture('sub_9'), 'failed', seconds(NOW)), NOW), { write: false, reason: 'not the current subscription' });
	assert.deepEqual(decideInvoiceEvent(row(), toInvoiceSnapshot(invoiceFixture(null), 'failed', seconds(NOW)), NOW), { write: false, reason: 'not the current subscription' });
	assert.deepEqual(decideInvoiceEvent(row({ stripeeventat: NOW }), toInvoiceSnapshot(invoiceFixture('sub_1'), 'failed', seconds(at(-1))), NOW), { write: false, reason: 'stale' });
});

test('grace expiry: a reminder with 7 days left, then the downgrade', () => {
	assert.equal(decideGrace({ status: 'past_due', graceuntil: at(10), graceremindedat: null }, NOW), null);
	assert.equal(decideGrace({ status: 'past_due', graceuntil: at(7), graceremindedat: null }, NOW), 'remind');
	assert.equal(decideGrace({ status: 'past_due', graceuntil: at(3), graceremindedat: at(-4) }, NOW), null, 'reminded once');
	assert.equal(decideGrace({ status: 'past_due', graceuntil: NOW, graceremindedat: at(-7) }, NOW), 'downgrade');
	assert.equal(decideGrace({ status: 'active', graceuntil: at(-3), graceremindedat: null }, NOW), null);
});

test('checkout only takes a paid plan and an interval', () => {
	assert.deepEqual(parseCheckoutChoice('artist', 'year'), { plan: 'artist', interval: 'year' });
	for (const [plan, interval] of [['free', 'month'], ['platinum', 'month'], ['artist', 'weekly'], [undefined, undefined], ['__proto__', 'month']]) {
		assert.equal(parseCheckoutChoice(plan, interval), undefined, `${plan} ${interval}`);
	}
});

test('a member already paying through Stripe goes to the portal instead', () => {
	assert.ok(hasLiveStripeSubscription({ status: 'active', stripesubscriptionid: 'sub_1' }));
	assert.ok(hasLiveStripeSubscription({ status: 'past_due', stripesubscriptionid: 'sub_1' }));
	assert.ok(!hasLiveStripeSubscription({ status: 'canceled', stripesubscriptionid: 'sub_1' }));
	assert.ok(!hasLiveStripeSubscription({ status: 'comp', stripesubscriptionid: null }));
	assert.ok(!hasLiveStripeSubscription(null));
});

const fakeStripe = () => {
	const calls = { customers: 0, sessions: [] as Stripe.Checkout.SessionCreateParams[] };
	const client: CheckoutClient = {
		customers: { create: async () => { calls.customers += 1; return { id: 'cus_new' }; } },
		checkout: { sessions: { create: async (params) => { calls.sessions.push(params); return { url: 'https://checkout.stripe.test/s' }; } } },
	};
	return { client, calls };
};

test('checkout reuses an existing customer and tags the subscription with the member', async () => {
	const { client, calls } = fakeStripe();
	const saved: string[] = [];
	const url = await checkoutSessionUrl({ userdetailsid: 42, email: 'a@b.test', customerId: 'cus_old', priceId: 'price_art_m', siteUrl: 'https://site.test' }, client, async (id) => { saved.push(id); });
	assert.equal(url, 'https://checkout.stripe.test/s');
	assert.equal(calls.customers, 0);
	assert.deepEqual(saved, []);
	const [session] = calls.sessions;
	assert.equal(session.customer, 'cus_old');
	assert.equal(session.mode, 'subscription');
	assert.equal(session.client_reference_id, '42');
	assert.deepEqual(session.subscription_data?.metadata, { userdetailsid: '42' });
	assert.deepEqual(session.line_items, [{ price: 'price_art_m', quantity: 1 }]);
	assert.equal(session.success_url, 'https://site.test/settings/plan?checkout=success');
});

test('checkout creates and saves a customer the first time', async () => {
	const { client, calls } = fakeStripe();
	const saved: string[] = [];
	await checkoutSessionUrl({ userdetailsid: 42, email: null, customerId: null, priceId: 'price_art_m', siteUrl: 'https://site.test' }, client, async (id) => { saved.push(id); });
	assert.equal(calls.customers, 1);
	assert.deepEqual(saved, ['cus_new']);
	assert.equal(calls.sessions[0].customer, 'cus_new');
});
