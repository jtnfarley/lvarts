import type { PlanKey } from '@/lib/models/plans';

// Server-only: Stripe price ids come from env (STRIPE_PRICE_SUPPORTER_MONTHLY ... STRIPE_PRICE_VENUE_YEARLY).

export type PaidPlanKey = Exclude<PlanKey, 'free'>;
export type BillingInterval = 'month' | 'year';

type Env = Record<string, string | undefined>;

const PAID_PLANS: PaidPlanKey[] = ['supporter', 'artist', 'venue'];

const envName = (plan: PaidPlanKey, interval: BillingInterval) =>
	`STRIPE_PRICE_${plan.toUpperCase()}_${interval === 'month' ? 'MONTHLY' : 'YEARLY'}`;

export const isPaidPlanKey = (value: unknown): value is PaidPlanKey => PAID_PLANS.some((plan) => plan === value);

export const isBillingInterval = (value: unknown): value is BillingInterval => value === 'month' || value === 'year';

export const priceIdFor = (plan: PaidPlanKey, interval: BillingInterval, env: Env = process.env): string => {
	const priceId = env[envName(plan, interval)];
	if (!priceId) throw new Error(`Missing ${envName(plan, interval)} env var`);
	return priceId;
};

// The price of a credit top-up pack (lib/credits/topup.ts).
export const creditTopupPriceId = (env: Env = process.env): string => {
	const priceId = env.STRIPE_PRICE_CREDITS_500;
	if (!priceId) throw new Error('Missing STRIPE_PRICE_CREDITS_500 env var');
	return priceId;
};

// Which plan and interval a Stripe price is, or undefined for a price that isn't a plan (a boost, say).
export const planForPriceId = (priceId: string, env: Env = process.env): { plan: PaidPlanKey; interval: BillingInterval } | undefined => {
	for (const plan of PAID_PLANS) {
		for (const interval of ['month', 'year'] as const) {
			if (env[envName(plan, interval)] === priceId) return { plan, interval };
		}
	}
	return undefined;
};
