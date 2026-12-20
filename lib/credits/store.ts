import type { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { PLANS } from '@/lib/plans/plans';
import { loadPlanKey } from '@/lib/plans/quota';
import { balanceAfter, creditPeriodKey, planRollover, planSpend, type CreditBalance, type LedgerInsert, type PoolSum } from '@/lib/credits/ledger';

// Trusted, NO authorization: callers pass the session member (agent actions, server components)
// or a member from a verified Stripe event. Every change runs under a per-member lock, and the
// partial unique indexes keep one grant and one expiry per month even if the lock were missed.

const lockMember = (tx: Prisma.TransactionClient, userdetailsid: number) =>
	tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`credits:${userdetailsid}`}))`;

const loadPools = (tx: Prisma.TransactionClient, userdetailsid: number) =>
	tx.$queryRaw<PoolSum[]>`
		SELECT periodkey, COALESCE(SUM(delta), 0)::int AS sum, bool_or(reason = 'monthly_grant') AS "hasGrant"
		FROM creditledger
		WHERE userdetailsid = ${userdetailsid}
		GROUP BY periodkey
	`;

const writeRows = async (tx: Prisma.TransactionClient, userdetailsid: number, rows: LedgerInsert[]) => {
	if (rows.length) await tx.creditledger.createMany({ data: rows.map((row) => ({ ...row, userdetailsid })), skipDuplicates: true });
};

// Writes this month's grant and last month's expiry if they are due, and returns the balance.
const settle = async (tx: Prisma.TransactionClient, userdetailsid: number, now: Date) => {
	await lockMember(tx, userdetailsid);
	const period = creditPeriodKey(now);
	const [pools, planKey] = await Promise.all([loadPools(tx, userdetailsid), loadPlanKey(userdetailsid, now)]);
	const inserts = planRollover(pools, period, PLANS[planKey].limits.agentCreditsPerMonth);
	await writeRows(tx, userdetailsid, inserts);
	return { pools, written: inserts, period, balance: balanceAfter(pools, inserts, period) };
};

export const getCreditBalance = async (userdetailsid: number, now: Date = new Date()): Promise<CreditBalance> =>
	prisma.$transaction(async (tx) => (await settle(tx, userdetailsid, now)).balance);

// Agent actions call this on the server before doing the work, with the action's price.
export const spendCredits = async (
	userdetailsid: number,
	actionKey: string,
	amount: number,
	now: Date = new Date(),
): Promise<{ ok: true; balance: CreditBalance } | { ok: false; balance: CreditBalance }> =>
	prisma.$transaction(async (tx) => {
		const { pools, written, period, balance } = await settle(tx, userdetailsid, now);
		const rows = planSpend(balance, amount, period, actionKey);
		if (!rows) return { ok: false, balance } as const;
		await writeRows(tx, userdetailsid, rows);
		return { ok: true, balance: balanceAfter(pools, [...written, ...rows], period) } as const;
	});

// From the Stripe webhook's transaction. ref is the Checkout Session id, so a repeat writes nothing.
export const recordTopup = async (tx: Prisma.TransactionClient, userdetailsid: number, credits: number, ref: string): Promise<void> => {
	await lockMember(tx, userdetailsid);
	await writeRows(tx, userdetailsid, [{ delta: credits, reason: 'topup', periodkey: null, ref }]);
};
