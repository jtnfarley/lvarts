import { isPlanKey, PLANS } from '@/lib/plans/plans';
import type { PlanKey, QuotaKind } from '@/lib/models/plans';
import { addMonths } from '@/lib/plans/comp';
import { approveHardship, endCompAction, grantCompAction, rejectHardship } from './actions';
import { findMembers, getMemberPlanDetail, getOpenHardshipRequests, getPlanStats } from './data';

export const dynamic = 'force-dynamic';

const KIND_LABELS: Record<QuotaKind, string> = { page: 'Pages', manager: 'Managers', audio: 'Audio', art: 'Art', zine: 'Zine this month' };

// YYYY-MM-DD in Eastern time, for the date inputs.
const dayInput = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const formatDate = (date: Date | null) => (date ? date.toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '—');

const PAID_PLANS = (Object.keys(PLANS) as PlanKey[]).filter((key) => key !== 'free');

async function MemberPlan({ member }: { member: Awaited<ReturnType<typeof findMembers>>[number] }) {
	const { membership, usage, overrides, audit } = await getMemberPlanDetail(member.id);
	const defaultUntil = dayInput(addMonths(new Date(), 3));

	return (
		<li className="flex flex-col gap-3 rounded border bg-white p-4 text-sm">
			<div>
				<span className="font-semibold">@{member.handle}</span> {member.displayname} · {member.User.email}
				{member.foundingmember && ' · founding member'}
			</div>
			<div>
				Plan: <b>{PLANS[membership.planKey].name}</b> · status {membership.status ?? 'none (Free)'}
				{membership.interval && ` · ${membership.interval}ly`}
				{membership.currentPeriodEnd && ` · period ends ${formatDate(membership.currentPeriodEnd)}`}
				{membership.graceUntil && ` · grace until ${formatDate(membership.graceUntil)}`}
				{membership.compUntil && ` · free until ${formatDate(membership.compUntil)}`}
			</div>
			<div>
				Usage: {usage.map(({ kind, used, limit }) => `${KIND_LABELS[kind]} ${used}/${limit ?? '∞'}`).join(' · ')}
				{overrides && ` · grandfathered: audio ${overrides.audiotracks ?? '—'}, art ${overrides.artposts ?? '—'}`}
			</div>
			{membership.paysThroughStripe ? (
				<p className="opacity-70">Pays through Stripe, so free months can&apos;t be granted.</p>
			) : (
				<form action={grantCompAction.bind(null, member.id)} className="flex flex-wrap items-center gap-2">
					<span>Grant</span>
					<select name="plan" defaultValue="artist" className="rounded border px-2 py-1">
						{PAID_PLANS.map((key) => <option key={key} value={key}>{PLANS[key].name}</option>)}
					</select>
					<span>free through</span>
					<input type="date" name="until" defaultValue={defaultUntil} className="rounded border px-2 py-1" />
					<select name="reason" defaultValue="admin" className="rounded border px-2 py-1">
						<option value="admin">admin</option>
						<option value="hardship">hardship</option>
					</select>
					<button type="submit" className="rounded border px-2 py-1">Grant</button>
				</form>
			)}
			{membership.status === 'comp' && (
				<form action={endCompAction.bind(null, member.id)}>
					<button type="submit" className="rounded border px-2 py-1 text-rose-700">End free months now</button>
				</form>
			)}
			{audit.length > 0 && (
				<ul className="opacity-70">
					{audit.map((entry) => (
						<li key={entry.id}>{formatDate(entry.createdat)} · {entry.action} by {entry.admin?.handle ? `@${entry.admin.handle}` : 'script'} · {JSON.stringify(entry.detail)}</li>
					))}
				</ul>
			)}
		</li>
	);
}

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
	const { q = '' } = await searchParams;
	const [stats, requests, members] = await Promise.all([getPlanStats(), getOpenHardshipRequests(), findMembers(q)]);
	const defaultUntil = dayInput(addMonths(new Date(), 3));

	return (
		<div className="mx-auto flex max-w-5xl flex-col gap-6 p-5">
			<h1 className="text-2xl">Plans</h1>

			<section className="flex flex-col gap-1 text-sm">
				<div>Members per plan: {(Object.keys(stats.byPlan) as PlanKey[]).map((key) => `${PLANS[key].name} ${stats.byPlan[key]}`).join(' · ')}</div>
				<div>Rows per status: {Object.entries(stats.byStatus).map(([status, count]) => `${status} ${count}`).join(' · ') || 'none'}</div>
				<div>Monthly revenue estimate: ${(stats.mrrCents / 100).toFixed(2)} (before Stripe fees; grants excluded)</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="text-lg font-medium">Hardship requests ({requests.length})</h2>
				{requests.length === 0 ? (
					<p className="text-sm opacity-70">No open requests.</p>
				) : (
					<ul className="flex flex-col gap-3">
						{requests.map((request) => (
							<li key={request.id} className="flex flex-col gap-2 rounded border bg-white p-4 text-sm">
								<div>
									<a href={`/user/${request.userdetails.handle}`} target="_blank" className="link">@{request.userdetails.handle}</a> asks for{' '}
									<b>{isPlanKey(request.plan) ? PLANS[request.plan].name : request.plan}</b> · {formatDate(request.createdat)}
								</div>
								{request.message && <p className="whitespace-pre-wrap">{request.message}</p>}
								<div className="flex flex-wrap items-center gap-2">
									<form action={approveHardship.bind(null, request.id)} className="flex items-center gap-2">
										<span>Free through</span>
										<input type="date" name="until" defaultValue={defaultUntil} className="rounded border px-2 py-1" />
										<button type="submit" className="rounded border px-2 py-1">Approve</button>
									</form>
									<form action={rejectHardship.bind(null, request.id)}>
										<button type="submit" className="rounded border px-2 py-1 text-rose-700">Reject</button>
									</form>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="text-lg font-medium">Find a member</h2>
				<form className="flex gap-2">
					<input name="q" defaultValue={q} placeholder="Handle, name or email" className="rounded border px-2 py-1 text-sm" />
					<button type="submit" className="rounded border px-2 py-1 text-sm">Search</button>
				</form>
				{q && members.length === 0 && <p className="text-sm opacity-70">No member matches.</p>}
				<ul className="flex flex-col gap-3">
					{members.map((member) => <MemberPlan key={member.id} member={member} />)}
				</ul>
			</section>
		</div>
	);
}
