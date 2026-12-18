'use client'

import Link from 'next/link';
import { useState } from 'react';
import { startCheckout } from '@/app/actions/billing';
import type { PlanDef, PlanKey } from '@/lib/models/plans';
import { PLANS } from '@/lib/plans/plans';

type Interval = 'month' | 'year';

const dollars = (cents: number) => `$${(cents / 100).toLocaleString('en-US')}`;

const price = (plan: PlanDef, interval: Interval) => {
	if (!plan.priceMonthlyCents) return 'Free';
	return interval === 'month' ? `${dollars(plan.priceMonthlyCents)}/month` : `${dollars(plan.priceYearlyCents)}/year`;
};

const ROWS: { label: string; value: (plan: PlanDef) => string }[] = [
	{ label: 'Pages you own', value: (plan) => String(plan.limits.pages) },
	{ label: 'Managers per page', value: (plan) => String(plan.limits.managersPerPage) },
	{ label: 'Audio tracks', value: (plan) => String(plan.limits.audioTracks) },
	{ label: 'Art gallery posts', value: (plan) => String(plan.limits.artPosts) },
	{ label: 'Zine posts', value: (plan) => (plan.limits.zinePostsPerMonth === null ? 'Unlimited' : `${plan.limits.zinePostsPerMonth} a month`) },
	{ label: 'Events', value: () => 'Unlimited' },
	{ label: 'Agent credits', value: () => 'Coming soon' },
];

// currentPlan is null when signed out. A member who already pays through Stripe is sent to
// the billing portal by startCheckout, so the same button works for them.
export default function PricingTable(props: { currentPlan: PlanKey | null }) {
	const { currentPlan } = props;
	const [interval, setBillingInterval] = useState<Interval>('month');
	const plans = Object.values(PLANS);

	const action = (plan: PlanDef) => {
		if (plan.key === currentPlan) return <span className='text-sm font-semibold'>Current plan</span>;
		if (plan.key === 'free') return null;
		if (!currentPlan) return <Link href='/' className='text-sm underline'>Sign in to upgrade</Link>;
		return (
			<form action={startCheckout.bind(null, plan.key, interval)}>
				<button type='submit' className='rounded-full bg-orange px-3.5 py-1.5 text-sm text-white cursor-pointer'>Choose {plan.name}</button>
			</form>
		);
	};

	return (
		<div className='flex flex-col gap-4'>
			<div role='radiogroup' aria-label='Billing' className='flex gap-2 self-start'>
				{(['month', 'year'] as const).map((value) => (
					<button key={value} type='button' role='radio' aria-checked={interval === value} onClick={() => setBillingInterval(value)}
						className={`rounded-full border px-3 py-1 text-sm ${interval === value ? 'bg-orange text-white border-orange' : 'border-lvartsmusic-border'}`}>
						{value === 'month' ? 'Monthly' : 'Yearly (2 months free)'}
					</button>
				))}
			</div>
			<div className='overflow-x-auto'>
				<table className='w-full text-sm'>
					<thead>
						<tr>
							<th className='p-2 text-left'></th>
							{plans.map((plan) => (
								<th key={plan.key} className='p-2 text-left align-top'>
									<span className='block'>{plan.name}</span>
									<span className='block font-normal'>{price(plan, interval)}</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{ROWS.map((row) => (
							<tr key={row.label} className='border-t border-lvartsmusic-border'>
								<th className='p-2 text-left font-semibold'>{row.label}</th>
								{plans.map((plan) => <td key={plan.key} className='p-2'>{row.value(plan)}</td>)}
							</tr>
						))}
						<tr className='border-t border-lvartsmusic-border'>
							<th></th>
							{plans.map((plan) => <td key={plan.key} className='p-2'>{action(plan)}</td>)}
						</tr>
					</tbody>
				</table>
			</div>
		</div>
	);
}
