import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { currentUser } from '@/app/data/currentUser';
import { getEffectivePlan, getUsage, hasOpenHardshipRequest } from '@/app/data/plans';
import HardshipRequestForm from '@/components/Plans/HardshipRequestForm';
import { getCreditBalance } from '@/lib/credits/store';
import { openBillingPortal } from '@/app/actions/billing';
import { PLANS } from '@/lib/plans/plans';
import type { QuotaKind } from '@/lib/models/plans';

export const metadata: Metadata = {
	title: 'Your plan - Lehigh Valley Art & Music',
	description: 'Your membership plan, usage and billing',
};

const LABELS: Record<QuotaKind, string> = {
	page: 'Pages you own',
	manager: 'Managers per page',
	audio: 'Audio tracks',
	art: 'Art gallery posts',
	zine: 'Zine posts this month',
};

const formatDay = (date: Date) => date.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' });

export default async function PlanSettings({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
	if (!SHOW_MEMBERSHIPS) notFound();
	const user = await currentUser();
	if (!user.userdetails) return null;
	const { checkout } = await searchParams;

	const [membership, usage, hardshipOpen, credits] = await Promise.all([
		getEffectivePlan(user.userdetails.id),
		getUsage(user.userdetails.id),
		hasOpenHardshipRequest(user.userdetails.id),
		getCreditBalance(user.userdetails.id),
	]);
	const plan = PLANS[membership.planKey];
	const now = new Date();
	const inGrace = membership.status === 'past_due' && membership.graceUntil !== null && membership.graceUntil > now;
	const onGrant = membership.status === 'comp' && membership.compUntil !== null && membership.compUntil > now;

	return (
		<div className="rounded-box lvartsmusic-card p-3 md:p-5">
			<h1 className="text-2xl font-bold">Your plan</h1>

			{checkout === 'success' && (
				<p className="mt-4 rounded border border-green-500 bg-green-100 px-3 py-2 text-sm text-green-800">
					Thank you! Your plan changes as soon as Stripe confirms the payment, usually within a minute. Reload this page to see it.
				</p>
			)}
			{inGrace && membership.graceUntil && (
				<p className="mt-4 rounded border border-red-400 bg-red-100 px-3 py-2 text-sm text-red-700">
					Your last payment didn&apos;t go through. Update your card by {formatDay(membership.graceUntil)} to keep {plan.name}.
				</p>
			)}

			<section className="mt-6">
				<p className="text-lg font-semibold">{plan.name}</p>
				{onGrant && membership.compUntil && <p className="text-sm text-lvartsmusic-muted">Free until {formatDay(membership.compUntil)}.</p>}
				{membership.paysThroughStripe && membership.currentPeriodEnd && !inGrace && (
					<p className="text-sm text-lvartsmusic-muted">
						Billed {membership.interval === 'year' ? 'yearly' : 'monthly'}; renews {formatDay(membership.currentPeriodEnd)}.
					</p>
				)}
				<div className="mt-3 flex flex-wrap gap-3">
					<Link href="/pricing" className="rounded-full bg-orange px-3.5 py-1.5 text-sm text-white">
						{membership.planKey === 'free' ? 'Upgrade' : 'Compare plans'}
					</Link>
					{membership.hasBillingAccount && (
						<form action={openBillingPortal}>
							<button type="submit" className="rounded-full border border-lvartsmusic-border px-3.5 py-1.5 text-sm cursor-pointer">Manage billing</button>
						</form>
					)}
				</div>
			</section>

			<section className="mt-8">
				<h2 className="text-lg font-semibold">Usage</h2>
				<ul className="mt-3 flex flex-col gap-3">
					{usage.map(({ kind, used, limit }) => (
						<li key={kind}>
							<div className="flex justify-between text-sm">
								<span>{LABELS[kind]}</span>
								<span>{limit === null ? `${used} (unlimited)` : `${used} of ${limit}`}</span>
							</div>
							{limit !== null && (
								<div className="mt-1 h-2 rounded-full bg-lvartsmusic-border" role="progressbar" aria-label={LABELS[kind]} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
									<div className={`h-2 rounded-full ${used >= limit ? 'bg-rose-500' : 'bg-orange'}`} style={{ width: `${Math.min(100, (used / Math.max(limit, 1)) * 100)}%` }} />
								</div>
							)}
						</li>
					))}
					<li className="text-sm">
						{LABELS.manager}: up to {plan.limits.managersPerPage} besides the owner
					</li>
				</ul>
				<p className="mt-4 text-sm text-lvartsmusic-muted">
					Posts made as a page count against the page owner&apos;s plan. Events are never limited. Changing plans never hides or deletes anything you&apos;ve posted.
				</p>
			</section>

			<section className="mt-8">
				<h2 className="text-lg font-semibold">Agent credits</h2>
				<p className="mt-1 text-sm">
					{credits.monthly} left this month{credits.topup > 0 && `, plus ${credits.topup} from top-ups`}.
				</p>
				<p className="mt-1 text-sm text-lvartsmusic-muted">
					Agents are coming soon. {plan.name} adds {plan.limits.agentCreditsPerMonth} credits each month; unused monthly credits don&apos;t carry over.
				</p>
			</section>

			{!membership.paysThroughStripe && (
				<section className="mt-8">
					<h2 className="text-lg font-semibold">Can&apos;t afford a plan? Ask us.</h2>
					<p className="mt-1 mb-3 text-sm text-lvartsmusic-muted">
						If the price keeps you from sharing your work, tell us which plan you need. We review every request.
					</p>
					{hardshipOpen ? <p className="text-sm">Your request is waiting for review. We&apos;ll email you.</p> : <HardshipRequestForm />}
				</section>
			)}
		</div>
	);
}
