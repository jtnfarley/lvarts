import type { PlanKey, SubscriptionState } from '@/lib/models/plans';
import { isPlanKey } from '@/lib/plans/plans';

// Which plan a member is on right now. Pure, so the rules are tested without a database.
// No row, an unknown plan, a canceled subscription, an expired grace period or an expired
// grant all mean Free.
export const resolvePlan = (subscription: SubscriptionState | null, now: Date): PlanKey => {
	if (!subscription || !isPlanKey(subscription.plan)) return 'free';

	switch (subscription.status) {
		case 'active':
		case 'trialing':
			return subscription.plan;
		case 'past_due':
			return subscription.graceuntil && subscription.graceuntil > now ? subscription.plan : 'free';
		case 'comp':
			return subscription.compuntil && subscription.compuntil > now ? subscription.plan : 'free';
		default:
			return 'free';
	}
};
