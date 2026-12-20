import type Stripe from 'stripe';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { sendPlanNotice } from '@/lib/plans/billingMail';
import { planForPriceId } from '@/lib/plans/stripePrices';
import { recordTopup } from '@/lib/credits/store';
import { toCreditTopup } from '@/lib/credits/topup';
import {
	decideInvoiceEvent,
	decideSubscriptionEvent,
	toInvoiceSnapshot,
	toSubscriptionSnapshot,
	type Decision,
	type SubscriptionRow,
} from '@/lib/plans/stripeSync';

// Trusted: writes subscriptions from a Stripe event with NO authorization. Only the webhook
// route calls it, after verifying Stripe's signature. Each event id is recorded in
// stripeevents inside the same transaction, so a repeated delivery changes nothing.

const HANDLED_EVENTS = new Set([
	'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
	'invoice.payment_failed', 'invoice.paid', 'checkout.session.completed',
]);

const rowSelect = {
	userdetailsid: true, plan: true, status: true, interval: true, stripesubscriptionid: true, currentperiodend: true,
	graceuntil: true, graceremindedat: true, compuntil: true, compreason: true, stripeeventat: true,
} as const;

export const isSubscriptionEvent = (type: string): boolean => HANDLED_EVENTS.has(type);

type Outcome = { userdetailsid: number; decision: Decision } | null;

const lockMember = (tx: Prisma.TransactionClient, userdetailsid: number) =>
	tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${userdetailsid}`}))`;

const memberForSubscription = async (tx: Prisma.TransactionClient, metadataId: number | null, customerId: string): Promise<number | null> => {
	if (metadataId && (await tx.userdetails.findUnique({ where: { id: metadataId }, select: { id: true } }))) return metadataId;
	return (await tx.subscriptions.findUnique({ where: { stripecustomerid: customerId }, select: { userdetailsid: true } }))?.userdetailsid ?? null;
};

const applySubscription = async (tx: Prisma.TransactionClient, event: Stripe.Event, subscription: Stripe.Subscription): Promise<Outcome> => {
	const snapshot = toSubscriptionSnapshot(subscription, event.created);
	const userdetailsid = await memberForSubscription(tx, snapshot.userdetailsid, snapshot.customerId);
	if (!userdetailsid) {
		console.warn(`Stripe ${event.type} ${event.id}: no member for subscription ${snapshot.subscriptionId}`);
		return null;
	}
	await lockMember(tx, userdetailsid);
	const current: SubscriptionRow | null = await tx.subscriptions.findUnique({ where: { userdetailsid }, select: rowSelect });
	const decision = decideSubscriptionEvent(current, snapshot, new Date(), (priceId) => planForPriceId(priceId));
	if (decision.write) {
		const data = { ...decision.data, stripecustomerid: snapshot.customerId, updatedat: new Date() };
		await tx.subscriptions.upsert({ where: { userdetailsid }, create: { userdetailsid, ...data }, update: data });
	}
	return { userdetailsid, decision };
};

const applyInvoice = async (tx: Prisma.TransactionClient, event: Stripe.Event, invoice: Stripe.Invoice, outcome: 'failed' | 'paid'): Promise<Outcome> => {
	const snapshot = toInvoiceSnapshot(invoice, outcome, event.created);
	if (!snapshot.subscriptionId) return null;
	const owner = await tx.subscriptions.findUnique({ where: { stripesubscriptionid: snapshot.subscriptionId }, select: { userdetailsid: true } });
	if (!owner) return null;
	await lockMember(tx, owner.userdetailsid);
	const current = await tx.subscriptions.findUnique({ where: { userdetailsid: owner.userdetailsid }, select: rowSelect });
	const decision = decideInvoiceEvent(current, snapshot, new Date());
	if (decision.write) {
		await tx.subscriptions.update({ where: { userdetailsid: owner.userdetailsid }, data: { ...decision.data, updatedat: new Date() } });
	}
	return { userdetailsid: owner.userdetailsid, decision };
};

// Links the Stripe customer to the member who checked out; the subscription events that
// follow carry the plan itself. A row made here has status canceled, which means Free.
const applyCheckout = async (tx: Prisma.TransactionClient, session: Stripe.Checkout.Session): Promise<Outcome> => {
	// A paid credit top-up: the credits go on the member's ledger, keyed by the session id.
	const topup = toCreditTopup(session);
	if (topup) {
		if (await tx.userdetails.findUnique({ where: { id: topup.userdetailsid }, select: { id: true } })) {
			await recordTopup(tx, topup.userdetailsid, topup.credits, topup.ref);
		}
		return null;
	}

	const userdetailsid = Number(session.client_reference_id);
	const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;
	if (session.mode !== 'subscription' || !Number.isInteger(userdetailsid) || !customerId) return null;
	if (!(await tx.userdetails.findUnique({ where: { id: userdetailsid }, select: { id: true } }))) return null;
	await lockMember(tx, userdetailsid);
	await tx.subscriptions.upsert({
		where: { userdetailsid },
		create: { userdetailsid, plan: 'free', status: 'canceled', stripecustomerid: customerId },
		update: { stripecustomerid: customerId, updatedat: new Date() },
	});
	return null;
};

const applyInTransaction = async (tx: Prisma.TransactionClient, event: Stripe.Event): Promise<Outcome> => {
	switch (event.type) {
		case 'customer.subscription.created':
		case 'customer.subscription.updated':
		case 'customer.subscription.deleted':
			return applySubscription(tx, event, event.data.object);
		case 'invoice.payment_failed':
			return applyInvoice(tx, event, event.data.object, 'failed');
		case 'invoice.paid':
			return applyInvoice(tx, event, event.data.object, 'paid');
		case 'checkout.session.completed':
			return applyCheckout(tx, event.data.object);
		default:
			return null;
	}
};

// A delivery of an event already recorded is skipped. Two deliveries at the same moment both
// pass the check, and the second fails on the primary key; Stripe retries it and it is skipped.
export const applyStripeEvent = async (event: Stripe.Event): Promise<void> => {
	const outcome = await prisma.$transaction(async (tx): Promise<Outcome> => {
		if (await tx.stripeevents.findUnique({ where: { id: event.id }, select: { id: true } })) return null;
		await tx.stripeevents.create({ data: { id: event.id, type: event.type } });
		return applyInTransaction(tx, event);
	});

	if (outcome?.decision.write && outcome.decision.notice) {
		const { data, notice } = outcome.decision;
		await sendPlanNotice(outcome.userdetailsid, notice, data.plan, data.graceuntil);
	}
};
