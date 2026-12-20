import { getEffectivePlan, getUsage } from '@/app/data/plans';
import type { WidgetData } from '@/lib/models/dashboard';
import { PLANS } from '@/lib/plans/plans';
import { getCreditBalance } from '@/lib/credits/store';

// Always the viewer's own plan and counts: viewerId is the session member (loadWidget).
export const loadPlanUsage = async (viewerId: number): Promise<WidgetData['planUsage']> => {
	const [membership, usage, credits] = await Promise.all([getEffectivePlan(viewerId), getUsage(viewerId), getCreditBalance(viewerId)]);
	return { planKey: membership.planKey, planName: PLANS[membership.planKey].name, usage, credits };
};
