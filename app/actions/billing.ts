'use server'

import { redirect } from 'next/navigation';
import { prisma } from '@/prisma';
import { isLoggedIn } from '@/app/data/currentUser';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { stripe } from '@/lib/stripe';
import { checkoutSessionUrl, creditTopupSessionUrl, hasLiveStripeSubscription, parseCheckoutChoice } from '@/lib/plans/checkout';
import { creditTopupPriceId, priceIdFor } from '@/lib/plans/stripePrices';

// Every export here is a public endpoint: the member comes from the session, and the plan
// is never trusted from the browser beyond picking which price to check out.

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

const portalUrl = async (customerId: string): Promise<string> =>
	(await stripe.billingPortal.sessions.create({ customer: customerId, return_url: `${siteUrl()}/settings/plan` })).url;

// Sends the member to Stripe Checkout for a paid plan, or to the Customer Portal when they
// already pay through Stripe (plan and interval changes happen there).
export const startCheckout = async (plan: unknown, interval: unknown): Promise<void> => {
	if (!SHOW_MEMBERSHIPS) throw new Error('Membership plans are not available yet');
	const user = await isLoggedIn();
	const userdetailsid = user?.userdetails?.id;
	if (!userdetailsid) throw new Error('Please sign in first');

	const choice = parseCheckoutChoice(plan, interval);
	if (!choice) throw new Error('Choose a paid plan and monthly or yearly billing');

	const row = await prisma.subscriptions.findUnique({
		where: { userdetailsid },
		select: { status: true, stripesubscriptionid: true, stripecustomerid: true },
	});
	if (row?.stripecustomerid && hasLiveStripeSubscription(row)) redirect(await portalUrl(row.stripecustomerid));

	// A new row only holds the customer; status canceled means Free, and a running grant keeps its status.
	const saveCustomerId = async (customerId: string) => {
		await prisma.subscriptions.upsert({
			where: { userdetailsid },
			create: { userdetailsid, plan: 'free', status: 'canceled', stripecustomerid: customerId },
			update: { stripecustomerid: customerId, updatedat: new Date() },
		});
	};

	const url = await checkoutSessionUrl(
		{ userdetailsid, email: user.email ?? null, customerId: row?.stripecustomerid ?? null, priceId: priceIdFor(choice.plan, choice.interval), siteUrl: siteUrl() },
		stripe,
		saveCustomerId,
	);
	redirect(url);
};

// Card updates, plan and interval changes and cancellation all happen in Stripe's portal.
export const openBillingPortal = async (): Promise<void> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) throw new Error('Please sign in first');

	const row = await prisma.subscriptions.findUnique({ where: { userdetailsid }, select: { stripecustomerid: true } });
	if (!row?.stripecustomerid) throw new Error('There is no billing account to manage yet');
	redirect(await portalUrl(row.stripecustomerid));
};

// Buys a pack of agent credits (lib/credits/topup.ts); the webhook adds them once Stripe says it's paid.
// Not offered in the UI until the first agent ships.
export const startCreditTopup = async (): Promise<void> => {
	if (!SHOW_MEMBERSHIPS) throw new Error('Agent credits are not available yet');
	const user = await isLoggedIn();
	const userdetailsid = user?.userdetails?.id;
	if (!userdetailsid) throw new Error('Please sign in first');

	const row = await prisma.subscriptions.findUnique({ where: { userdetailsid }, select: { stripecustomerid: true } });
	const url = await creditTopupSessionUrl(
		{ userdetailsid, email: user.email ?? null, customerId: row?.stripecustomerid ?? null, priceId: creditTopupPriceId(), siteUrl: siteUrl() },
		stripe,
	);
	redirect(url);
};
