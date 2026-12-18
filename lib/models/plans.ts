export type PlanKey = 'free' | 'supporter' | 'artist' | 'venue';

export type PlanLimits = {
	pages: number; // owned pages
	managersPerPage: number; // managers besides the owner
	audioTracks: number; // live audio posts
	audioMaxSeconds: number; // shown on /pricing, not enforced yet
	audioMaxBytes: number; // shown on /pricing, not enforced yet
	radioTracks: number; // shown on /pricing, not enforced yet
	artPosts: number; // live art posts
	zinePostsPerMonth: number | null; // null = unlimited
	agentCreditsPerMonth: number;
	feedBoostsPerMonth: number;
};

export type PlanBadge = 'supporter' | 'artist' | 'venue';

export type PlanDef = {
	key: PlanKey;
	name: string;
	priceMonthlyCents: number;
	priceYearlyCents: number;
	limits: PlanLimits;
	badge: PlanBadge | null;
};

// The kinds of item a plan limits. Events and ordinary posts are never limited.
export type QuotaKind = 'page' | 'manager' | 'audio' | 'art' | 'zine';

// What a blocked action returns, so the form can say "5 of 5 tracks on Free" and link to /pricing.
export type QuotaError = { error: 'quota'; kind: QuotaKind; used: number; limit: number; planName: string };

// limit null means unlimited.
export type QuotaCheck = { allowed: boolean; kind: QuotaKind; used: number; limit: number | null; planKey: PlanKey; planName: string };

// The subscription fields the plan decision reads; no row means Free.
export type SubscriptionState = {
	plan: string;
	status: string;
	graceuntil: Date | null;
	compuntil: Date | null;
};

// One limited kind on /settings/plan: limit null means unlimited.
export type PlanUsage = { kind: QuotaKind; used: number; limit: number | null };

// What /settings/plan shows about the member's plan; dates are null when they don't apply.
export type Membership = {
	planKey: PlanKey;
	status: string | null; // null: no subscription row
	interval: string | null;
	currentPeriodEnd: Date | null;
	graceUntil: Date | null;
	compUntil: Date | null;
	hasBillingAccount: boolean;
	paysThroughStripe: boolean;
};
