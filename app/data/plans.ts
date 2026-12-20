import { prisma } from '@/prisma';
import type { Membership, PlanKey, PlanUsage, QuotaKind } from '@/lib/models/plans';
import { hasLiveStripeSubscription } from '@/lib/plans/checkout';
import { effectiveLimit, loadPlanKey, planLimit, usageQuery } from '@/lib/plans/quota';
import { resolvePlan } from '@/lib/plans/resolve';

// Plain reads for server components; not a 'use server' file, so none of this is an endpoint.
// Callers pass the session member's id.

export const getEffectivePlan = async (userdetailsid: number, now: Date = new Date()): Promise<Membership> => {
	const row = await prisma.subscriptions.findUnique({ where: { userdetailsid } });
	return {
		planKey: resolvePlan(row, now),
		status: row?.status ?? null,
		interval: row?.interval ?? null,
		currentPeriodEnd: row?.currentperiodend ?? null,
		graceUntil: row?.graceuntil ?? null,
		compUntil: row?.compuntil ?? null,
		hasBillingAccount: Boolean(row?.stripecustomerid),
		paysThroughStripe: hasLiveStripeSubscription(row),
	};
};

const USAGE_KINDS: QuotaKind[] = ['page', 'audio', 'art', 'zine'];

// Counts for every per-member limit (managers are per page, so they are not here). Reads only:
// unlike checkQuota it never clears a grandfathered override.
export const getUsage = async (userdetailsid: number, now: Date = new Date()): Promise<PlanUsage[]> => {
	const [planKey, overrides] = await Promise.all([
		getEffectivePlan(userdetailsid, now).then((membership) => membership.planKey),
		prisma.planlimitoverrides.findUnique({ where: { userdetailsid }, select: { audiotracks: true, artposts: true } }),
	]);
	const counts = await Promise.all(
		USAGE_KINDS.map(async (kind) => (await prisma.$queryRaw<{ used: number }[]>(usageQuery(kind, userdetailsid, { now })))[0].used),
	);
	const overrideFor: Partial<Record<QuotaKind, number | null>> = { audio: overrides?.audiotracks, art: overrides?.artposts };
	return USAGE_KINDS.map((kind, index) => {
		const used = counts[index];
		return { kind, used, limit: effectiveLimit(planLimit(planKey, kind), overrideFor[kind] ?? null, used).limit };
	});
};

// The plan of a page's owner; a placeholder page has no owner and counts as Free.
export const getPageOwnerPlan = async (pageId: number): Promise<PlanKey> => {
	const owner = await prisma.pagemanagers.findFirst({ where: { pageid: pageId, role: 'owner' }, select: { userdetailsid: true } });
	return owner ? loadPlanKey(owner.userdetailsid) : 'free';
};

export const hasOpenHardshipRequest = async (userdetailsid: number): Promise<boolean> =>
	(await prisma.hardshiprequests.count({ where: { userdetailsid, status: 'open' } })) > 0;
