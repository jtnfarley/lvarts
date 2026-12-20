import type Stripe from 'stripe';

// A top-up is a one-time Stripe Checkout (payment mode) for a fixed pack of credits. The price
// id comes from STRIPE_PRICE_CREDITS_500. Top-ups never expire.
export const CREDIT_TOPUP = { credits: 500, priceCents: 500 } as const;

// startCreditTopup puts these on the Checkout Session; the webhook reads them back.
export const topupMetadata = (userdetailsid: number) => ({ kind: 'credits', userdetailsid: String(userdetailsid), credits: String(CREDIT_TOPUP.credits) });

// The top-up a completed Checkout Session pays for, or null when it is something else or not
// paid. Only the one pack size we sell is accepted.
export const toCreditTopup = (session: Stripe.Checkout.Session): { userdetailsid: number; credits: number; ref: string } | null => {
	if (session.mode !== 'payment' || session.payment_status !== 'paid' || session.metadata?.kind !== 'credits') return null;
	const userdetailsid = Number(session.metadata.userdetailsid);
	const credits = Number(session.metadata.credits);
	if (!Number.isInteger(userdetailsid) || userdetailsid <= 0 || credits !== CREDIT_TOPUP.credits) return null;
	return { userdetailsid, credits, ref: session.id };
};
