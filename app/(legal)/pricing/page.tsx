import type { Metadata } from 'next';
import { PLANS } from '@/lib/plans/plans';
import type { PlanDef } from '@/lib/models/plans';

export const metadata: Metadata = {
	title: 'Membership plans - Lehigh Valley Art & Music',
	description: 'What each Lehigh Valley Art & Music membership plan includes.',
};

const dollars = (cents: number) => (cents === 0 ? 'Free' : `$${cents / 100}`);

const ROWS: { label: string; value: (plan: PlanDef) => string }[] = [
	{ label: 'Price', value: (plan) => (plan.priceMonthlyCents ? `${dollars(plan.priceMonthlyCents)}/month or ${dollars(plan.priceYearlyCents)}/year` : 'Free') },
	{ label: 'Pages you own', value: (plan) => String(plan.limits.pages) },
	{ label: 'Managers per page', value: (plan) => String(plan.limits.managersPerPage) },
	{ label: 'Audio tracks', value: (plan) => String(plan.limits.audioTracks) },
	{ label: 'Art gallery posts', value: (plan) => String(plan.limits.artPosts) },
	{ label: 'Zine posts', value: (plan) => (plan.limits.zinePostsPerMonth === null ? 'Unlimited' : `${plan.limits.zinePostsPerMonth} a month`) },
];

// A placeholder until paid plans can be bought: it shows the limits so "Upgrade for more" has somewhere to go.
export default function Pricing() {
	const plans = Object.values(PLANS);
	return (
		<>
			<h1 className="text-2xl font-bold">Membership plans</h1>
			<p>Paid plans are coming soon. Until then everyone is on Free. Events are unlimited on every plan, and no plan buys a place on the calendar.</p>
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr>
							<th className="p-2 text-left"></th>
							{plans.map((plan) => <th key={plan.key} className="p-2 text-left">{plan.name}</th>)}
						</tr>
					</thead>
					<tbody>
						{ROWS.map((row) => (
							<tr key={row.label} className="border-t border-lvartsmusic-border">
								<th className="p-2 text-left font-semibold">{row.label}</th>
								{plans.map((plan) => <td key={plan.key} className="p-2">{row.value(plan)}</td>)}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}
