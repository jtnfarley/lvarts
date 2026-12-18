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

export type PlanDef = {
	key: PlanKey;
	name: string;
	priceMonthlyCents: number;
	priceYearlyCents: number;
	limits: PlanLimits;
	badge: 'supporter' | 'artist' | 'venue' | null;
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
