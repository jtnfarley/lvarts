import type Stripe from 'stripe';
import { isBillingInterval, isPaidPlanKey, type BillingInterval, type PaidPlanKey } from '@/lib/plans/stripePrices';
import { topupMetadata } from '@/lib/credits/topup';

// The Stripe calls behind startCheckout, with the client passed in so tests use a fake.

export type CheckoutClient = {
	customers: { create: (params: Stripe.CustomerCreateParams) => Promise<{ id: string }> };
	checkout: { sessions: { create: (params: Stripe.Checkout.SessionCreateParams) => Promise<{ url: string | null }> } };
};

export const parseCheckoutChoice = (plan: unknown, interval: unknown): { plan: PaidPlanKey; interval: BillingInterval } | undefined =>
	isPaidPlanKey(plan) && isBillingInterval(interval) ? { plan, interval } : undefined;

// A member already paying through Stripe changes plans in the Customer Portal, not a second checkout.
export const hasLiveStripeSubscription = (row: { status: string; stripesubscriptionid: string | null } | null): boolean =>
	Boolean(row?.stripesubscriptionid) && (row?.status === 'active' || row?.status === 'trialing' || row?.status === 'past_due');

type CheckoutInput = {
	userdetailsid: number;
	email: string | null;
	customerId: string | null;
	priceId: string;
	siteUrl: string;
};

// Reuses the member's Stripe customer, or creates one and saves it before checkout starts.
// The member id goes on the subscription's metadata so its events find the member.
export const checkoutSessionUrl = async (input: CheckoutInput, client: CheckoutClient, saveCustomerId: (customerId: string) => Promise<void>): Promise<string> => {
	let customerId = input.customerId;
	if (!customerId) {
		const customer = await client.customers.create({
			...(input.email && { email: input.email }),
			metadata: { userdetailsid: String(input.userdetailsid) },
		});
		customerId = customer.id;
		await saveCustomerId(customerId);
	}

	const session = await client.checkout.sessions.create({
		mode: 'subscription',
		customer: customerId,
		client_reference_id: String(input.userdetailsid),
		line_items: [{ price: input.priceId, quantity: 1 }],
		subscription_data: { metadata: { userdetailsid: String(input.userdetailsid) } },
		success_url: `${input.siteUrl}/settings/plan?checkout=success`,
		cancel_url: `${input.siteUrl}/settings/plan?checkout=canceled`,
	});
	if (!session.url) throw new Error('Stripe returned a checkout session without a URL');
	return session.url;
};

// A one-time payment for a pack of credits. It reuses the member's Stripe customer when there
// is one, and otherwise only prefills the email (a top-up needs no saved customer).
export const creditTopupSessionUrl = async (input: CheckoutInput, client: CheckoutClient): Promise<string> => {
	const buyer: Pick<Stripe.Checkout.SessionCreateParams, 'customer' | 'customer_email'> = {};
	if (input.customerId) buyer.customer = input.customerId;
	else if (input.email) buyer.customer_email = input.email;

	const session = await client.checkout.sessions.create({
		mode: 'payment',
		...buyer,
		client_reference_id: String(input.userdetailsid),
		line_items: [{ price: input.priceId, quantity: 1 }],
		metadata: topupMetadata(input.userdetailsid),
		success_url: `${input.siteUrl}/settings/plan?topup=success`,
		cancel_url: `${input.siteUrl}/settings/plan`,
	});
	if (!session.url) throw new Error('Stripe returned a checkout session without a URL');
	return session.url;
};
