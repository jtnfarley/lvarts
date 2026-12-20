import type { PlanKey } from '@/lib/models/plans';
import { PLANS } from '@/lib/plans/plans';
import { resolvePlan } from '@/lib/plans/resolve';

// The numbers at the top of /admin/plans. Pure, so it is tested without a database.

type StatsRow = { plan: string; status: string; interval: string | null; graceuntil: Date | null; compuntil: Date | null };

export type PlanStats = {
	byPlan: Record<PlanKey, number>;
	byStatus: Record<string, number>;
	mrrCents: number; // monthly revenue estimate from members who pay right now
};

export const planStats = (rows: StatsRow[], memberCount: number, now: Date): PlanStats => {
	const byPlan: Record<PlanKey, number> = { free: 0, supporter: 0, artist: 0, venue: 0 };
	const byStatus: Record<string, number> = {};
	let mrrCents = 0;

	for (const row of rows) {
		const planKey = resolvePlan(row, now);
		byPlan[planKey] += 1;
		byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
		// Grants pay nothing; past_due still counts while it keeps the plan.
		if (planKey !== 'free' && row.status !== 'comp') {
			mrrCents += row.interval === 'year' ? Math.round(PLANS[planKey].priceYearlyCents / 12) : PLANS[planKey].priceMonthlyCents;
		}
	}
	// Members with no row are on Free; rows that resolve to Free were counted above.
	byPlan.free += Math.max(0, memberCount - rows.length);
	return { byPlan, byStatus, mrrCents };
};
