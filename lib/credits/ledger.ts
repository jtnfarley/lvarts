import { easternParts } from '@/lib/cards/text';

// The credit ledger's rules. Pure, so they are tested without a database (npm run test:credits).
//
// Two pools: the monthly pool (rows with a periodkey: the month's grant, spends drawn from it,
// and its expiry) and the top-up pool (rows without one), which never expires. Each pool's
// balance is the sum of its rows.

export type CreditReason = 'monthly_grant' | 'topup' | 'spend' | 'admin_adjust' | 'expire';

export type CreditBalance = { monthly: number; topup: number; total: number };

// One group of ledger rows: periodkey null is the top-up pool.
export type PoolSum = { periodkey: string | null; sum: number; hasGrant: boolean };

export type LedgerInsert = { delta: number; reason: CreditReason; periodkey: string | null; ref: string | null };

// The month a grant belongs to, in Eastern time like the zine limits: '2027-01'.
export const creditPeriodKey = (now: Date): string => {
	const { year, month } = easternParts(now);
	return `${year}-${String(month).padStart(2, '0')}`;
};

// What a member's first read or spend in a month writes: an expiry for what is left of every
// earlier month, and this month's grant if it isn't there yet.
export const planRollover = (sums: PoolSum[], currentPeriod: string, monthlyGrant: number): LedgerInsert[] => {
	const inserts: LedgerInsert[] = [];
	for (const pool of sums) {
		if (pool.periodkey !== null && pool.periodkey < currentPeriod && pool.sum > 0) {
			inserts.push({ delta: -pool.sum, reason: 'expire', periodkey: pool.periodkey, ref: null });
		}
	}
	const granted = sums.some((pool) => pool.periodkey === currentPeriod && pool.hasGrant);
	if (!granted && monthlyGrant > 0) {
		inserts.push({ delta: monthlyGrant, reason: 'monthly_grant', periodkey: currentPeriod, ref: null });
	}
	return inserts;
};

// The balance once the rollover's rows are written.
export const balanceAfter = (sums: PoolSum[], inserts: LedgerInsert[], currentPeriod: string): CreditBalance => {
	const poolTotal = (periodkey: string | null) =>
		[...sums.map((pool) => ({ periodkey: pool.periodkey, delta: pool.sum })), ...inserts]
			.filter((row) => row.periodkey === periodkey)
			.reduce((total, row) => total + row.delta, 0);
	const monthly = Math.max(0, poolTotal(currentPeriod));
	const topup = Math.max(0, poolTotal(null));
	return { monthly, topup, total: monthly + topup };
};

// A spend draws from this month's credits first, then top-ups. Null when the member is short,
// in which case nothing is written.
export const planSpend = (balance: CreditBalance, amount: number, currentPeriod: string, actionKey: string): LedgerInsert[] | null => {
	if (!Number.isInteger(amount) || amount <= 0) throw new Error(`A credit spend must be a positive whole number, got ${amount}`);
	if (amount > balance.total) return null;

	const fromMonthly = Math.min(amount, balance.monthly);
	const fromTopup = amount - fromMonthly;
	const rows: LedgerInsert[] = [];
	if (fromMonthly > 0) rows.push({ delta: -fromMonthly, reason: 'spend', periodkey: currentPeriod, ref: actionKey });
	if (fromTopup > 0) rows.push({ delta: -fromTopup, reason: 'spend', periodkey: null, ref: actionKey });
	return rows;
};
