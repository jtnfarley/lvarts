import type { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { easternWallTimeToDate } from '@/lib/cards/text';
import { hasLiveStripeSubscription } from '@/lib/plans/checkout';
import { isPaidPlanKey, type PaidPlanKey } from '@/lib/plans/stripePrices';

// Comps: a paid plan for free until a date (admin grants, hardship requests, founding members).
// Trusted, NO authorization: callers are the admin actions (after their admin check) and scripts.
// A member who already pays through Stripe can't be given a comp, since the two would share one row.

export type CompReason = 'founding' | 'hardship' | 'admin';
export type CompGrant = { plan: PaidPlanKey; compuntil: Date; reason: CompReason };

const DAY_MS = 24 * 60 * 60 * 1000;
export const COMP_REMINDER_DAYS_LEFT = 7;
export const FOUNDING_MONTHS = 3;

const isAdminReason = (value: unknown): value is 'hardship' | 'admin' => value === 'hardship' || value === 'admin';

// The admin form sends a plan, the last free day (YYYY-MM-DD) and a reason. The grant runs
// until midnight Eastern at the end of that day.
export const parseCompGrant = (input: { plan: unknown; until: unknown; reason: unknown }, now: Date): { ok: true; grant: CompGrant } | { ok: false; error: string } => {
	if (!isPaidPlanKey(input.plan)) return { ok: false, error: 'Choose a paid plan' };
	if (!isAdminReason(input.reason)) return { ok: false, error: 'Choose hardship or admin as the reason' };
	const match = typeof input.until === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.until) : null;
	if (!match) return { ok: false, error: 'Enter the last free day as YYYY-MM-DD' };
	const [year, month, day] = match.slice(1).map(Number);
	if (month < 1 || month > 12 || day < 1 || day > 31) return { ok: false, error: 'That date does not exist' };
	const compuntil = easternWallTimeToDate(year, month, day + 1);
	if (compuntil <= now) return { ok: false, error: 'The last free day must be today or later' };
	return { ok: true, grant: { plan: input.plan, compuntil, reason: input.reason } };
};

export const addMonths = (date: Date, months: number): Date => {
	const result = new Date(date);
	result.setUTCMonth(result.getUTCMonth() + months);
	return result;
};

export const compRowData = (grant: CompGrant) => ({
	plan: grant.plan,
	status: 'comp',
	interval: null,
	compuntil: grant.compuntil,
	compreason: grant.reason,
	compremindedat: null,
	graceuntil: null,
	graceremindedat: null,
});

type CompRow = { status: string; stripesubscriptionid: string | null; compuntil: Date | null } | null;

const hasRunningComp = (row: CompRow, now: Date) => row?.status === 'comp' && row.compuntil !== null && row.compuntil > now;

// Founding members get Artist for 3 months, unless they already pay or already have a grant
// that lasts at least as long. Everyone gets the badge either way.
export const foundingGrant = (row: CompRow, now: Date): CompGrant | 'paying' | 'has_grant' => {
	if (hasLiveStripeSubscription(row)) return 'paying';
	const compuntil = addMonths(now, FOUNDING_MONTHS);
	if (hasRunningComp(row, now) && row?.compuntil && row.compuntil >= compuntil) return 'has_grant';
	return { plan: 'artist', compuntil, reason: 'founding' };
};

export const decideCompReminder = (row: { status: string; compuntil: Date | null; compremindedat: Date | null }, now: Date): boolean =>
	row.status === 'comp' && row.compuntil !== null && row.compuntil > now && !row.compremindedat
	&& row.compuntil.getTime() - COMP_REMINDER_DAYS_LEFT * DAY_MS <= now.getTime();

const lockMember = (tx: Prisma.TransactionClient, userdetailsid: number) =>
	tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${userdetailsid}`}))`;

const audit = (tx: Prisma.TransactionClient, adminId: number | null, targetId: number, action: string, detail: Prisma.InputJsonObject) =>
	tx.planauditlog.create({ data: { adminuserdetailsid: adminId, targetuserdetailsid: targetId, action, detail } });

const subscriptionSelect = { status: true, stripesubscriptionid: true, compuntil: true } as const;

export const grantComp = async (targetId: number, grant: CompGrant, adminId: number | null, action = 'grant_comp'): Promise<{ ok: true } | { ok: false; error: string }> =>
	prisma.$transaction(async (tx) => {
		await lockMember(tx, targetId);
		const row = await tx.subscriptions.findUnique({ where: { userdetailsid: targetId }, select: subscriptionSelect });
		if (hasLiveStripeSubscription(row)) return { ok: false, error: 'This member already pays through Stripe' } as const;

		const data = { ...compRowData(grant), updatedat: new Date() };
		await tx.subscriptions.upsert({ where: { userdetailsid: targetId }, create: { userdetailsid: targetId, ...data }, update: data });
		await audit(tx, adminId, targetId, action, { plan: grant.plan, until: grant.compuntil.toISOString(), reason: grant.reason });
		return { ok: true } as const;
	});

// The member falls back to Free (status canceled, as for an ended subscription).
export const endComp = async (targetId: number, adminId: number | null): Promise<{ ok: true } | { ok: false; error: string }> =>
	prisma.$transaction(async (tx) => {
		await lockMember(tx, targetId);
		const now = new Date();
		const { count } = await tx.subscriptions.updateMany({ where: { userdetailsid: targetId, status: 'comp' }, data: { status: 'canceled', compuntil: now, updatedat: now } });
		if (!count) return { ok: false, error: 'This member has no grant to end' } as const;
		await audit(tx, adminId, targetId, 'end_comp', {});
		return { ok: true } as const;
	});

// Founding script: the badge for good, and the grant from foundingGrant.
export const makeFoundingMember = async (targetId: number, now: Date): Promise<'granted' | 'paying' | 'has_grant'> =>
	prisma.$transaction(async (tx) => {
		await lockMember(tx, targetId);
		await tx.userdetails.update({ where: { id: targetId }, data: { foundingmember: true } });
		const row = await tx.subscriptions.findUnique({ where: { userdetailsid: targetId }, select: subscriptionSelect });
		const grant = foundingGrant(row, now);
		if (typeof grant === 'string') return grant;

		const data = { ...compRowData(grant), updatedat: now };
		await tx.subscriptions.upsert({ where: { userdetailsid: targetId }, create: { userdetailsid: targetId, ...data }, update: data });
		await audit(tx, null, targetId, 'founding', { plan: grant.plan, until: grant.compuntil.toISOString(), reason: grant.reason });
		return 'granted';
	});
