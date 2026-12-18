import type { PlanBadge, PlanDef, PlanKey } from '@/lib/models/plans';

// The membership plans. They live in code, so changing a limit needs no migration.
// Browser-safe: the pricing page and forms import it too.

const MB = 1024 * 1024;

export const PLANS: Record<PlanKey, PlanDef> = {
	free: {
		key: 'free',
		name: 'Free',
		priceMonthlyCents: 0,
		priceYearlyCents: 0,
		limits: {
			pages: 1, managersPerPage: 3, audioTracks: 5, audioMaxSeconds: 10 * 60, audioMaxBytes: 50 * MB, radioTracks: 1,
			artPosts: 5, zinePostsPerMonth: 5, agentCreditsPerMonth: 50, feedBoostsPerMonth: 0,
		},
		badge: null,
	},
	supporter: {
		key: 'supporter',
		name: 'Supporter',
		priceMonthlyCents: 300,
		priceYearlyCents: 3000,
		limits: {
			pages: 1, managersPerPage: 3, audioTracks: 5, audioMaxSeconds: 10 * 60, audioMaxBytes: 50 * MB, radioTracks: 1,
			artPosts: 10, zinePostsPerMonth: 10, agentCreditsPerMonth: 300, feedBoostsPerMonth: 0,
		},
		badge: 'supporter',
	},
	artist: {
		key: 'artist',
		name: 'Artist',
		priceMonthlyCents: 800,
		priceYearlyCents: 8000,
		limits: {
			pages: 3, managersPerPage: 10, audioTracks: 50, audioMaxSeconds: 30 * 60, audioMaxBytes: 200 * MB, radioTracks: 10,
			artPosts: 150, zinePostsPerMonth: null, agentCreditsPerMonth: 500, feedBoostsPerMonth: 1,
		},
		badge: 'artist',
	},
	venue: {
		key: 'venue',
		name: 'Venue & Business',
		priceMonthlyCents: 2000,
		priceYearlyCents: 20000,
		limits: {
			pages: 5, managersPerPage: 25, audioTracks: 50, audioMaxSeconds: 30 * 60, audioMaxBytes: 200 * MB, radioTracks: 10,
			artPosts: 150, zinePostsPerMonth: null, agentCreditsPerMonth: 1500, feedBoostsPerMonth: 4,
		},
		badge: 'venue',
	},
};

// The owner's plan badge on a page they own. The Venue & Business badge only shows on a page an admin verified.
export const pageBadge = (ownerPlan: PlanKey, verified: boolean): PlanBadge | null => {
	const badge = PLANS[ownerPlan].badge;
	return badge === 'venue' && !verified ? null : badge;
};

export const isPlanKey = (value: unknown): value is PlanKey => typeof value === 'string' && Object.hasOwn(PLANS, value);
