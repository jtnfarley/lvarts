import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { isLoggedIn } from '@/app/data/currentUser';
import { getEffectivePlan } from '@/app/data/plans';
import PricingTable from '@/components/Plans/PricingTable';

export const metadata: Metadata = {
	title: 'Membership plans - Lehigh Valley Art & Music',
	description: 'What each Lehigh Valley Art & Music membership plan includes.',
};

export default async function Pricing() {
	if (!SHOW_MEMBERSHIPS) notFound();
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	const currentPlan = userdetailsid ? (await getEffectivePlan(userdetailsid)).planKey : null;

	return (
		<>
			<h1 className="text-2xl font-bold">Membership plans</h1>
			<p>
				Paid plans give you room for more pages, tracks and art, and keep the site running. Events are unlimited
				on every plan, and no plan buys a place on the calendar.
			</p>
			<PricingTable currentPlan={currentPlan} />
			<p className="text-sm text-lvartsmusic-muted">
				Changing or canceling a plan never hides or deletes anything you&apos;ve posted. Payments are handled by Stripe.
			</p>
		</>
	);
}
