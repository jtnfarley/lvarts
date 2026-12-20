import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type Stripe from 'stripe';
import { balanceAfter, creditPeriodKey, planRollover, planSpend, type PoolSum } from './ledger';
import { CREDIT_TOPUP, toCreditTopup } from './topup';
import { creditTopupSessionUrl, type CheckoutClient } from '@/lib/plans/checkout';

const MARCH = '2027-03';

test('credit months follow Eastern time', () => {
	assert.equal(creditPeriodKey(new Date('2027-04-01T03:30:00Z')), MARCH, 'still March 31 in Allentown');
	assert.equal(creditPeriodKey(new Date('2027-04-01T04:00:00Z')), '2027-04');
	assert.equal(creditPeriodKey(new Date('2027-12-15T12:00:00Z')), '2027-12');
});

test('the monthly grant is written on the first read of a month, and only once', () => {
	assert.deepEqual(planRollover([], MARCH, 50), [{ delta: 50, reason: 'monthly_grant', periodkey: MARCH, ref: null }]);
	const afterGrant: PoolSum[] = [{ periodkey: MARCH, sum: 50, hasGrant: true }];
	assert.deepEqual(planRollover(afterGrant, MARCH, 50), [], 'a second read in the same month writes nothing');
	assert.deepEqual(planRollover([{ periodkey: MARCH, sum: 0, hasGrant: true }], MARCH, 50), [], 'even when it is all spent');
	assert.deepEqual(planRollover([], MARCH, 0), [], 'no grant row for a plan with no credits');
});

test('unused monthly credits expire, top-ups never do', () => {
	const pools: PoolSum[] = [
		{ periodkey: '2027-01', sum: 0, hasGrant: true },
		{ periodkey: '2027-02', sum: 120, hasGrant: true },
		{ periodkey: null, sum: 500, hasGrant: false },
	];
	const inserts = planRollover(pools, MARCH, 300);
	assert.deepEqual(inserts, [
		{ delta: -120, reason: 'expire', periodkey: '2027-02', ref: null },
		{ delta: 300, reason: 'monthly_grant', periodkey: MARCH, ref: null },
	]);
	assert.deepEqual(balanceAfter(pools, inserts, MARCH), { monthly: 300, topup: 500, total: 800 });
	// Rows are summed per month, so after its expiry February adds up to 0.
	const afterExpiry: PoolSum[] = [{ periodkey: '2027-02', sum: 0, hasGrant: true }, { periodkey: MARCH, sum: 300, hasGrant: true }, { periodkey: null, sum: 500, hasGrant: false }];
	assert.deepEqual(planRollover(afterExpiry, MARCH, 300), [], 'an expired month is not expired again');
});

test('a spend draws from this month first, then top-ups', () => {
	const balance = { monthly: 30, topup: 500, total: 530 };
	assert.deepEqual(planSpend(balance, 20, MARCH, 'agent.draft'), [{ delta: -20, reason: 'spend', periodkey: MARCH, ref: 'agent.draft' }]);
	assert.deepEqual(planSpend(balance, 50, MARCH, 'agent.draft'), [
		{ delta: -30, reason: 'spend', periodkey: MARCH, ref: 'agent.draft' },
		{ delta: -20, reason: 'spend', periodkey: null, ref: 'agent.draft' },
	]);
	assert.deepEqual(planSpend({ monthly: 0, topup: 40, total: 40 }, 40, MARCH, 'agent.draft'), [{ delta: -40, reason: 'spend', periodkey: null, ref: 'agent.draft' }]);

	const pools: PoolSum[] = [{ periodkey: MARCH, sum: 30, hasGrant: true }, { periodkey: null, sum: 500, hasGrant: false }];
	const rows = planSpend(balance, 50, MARCH, 'agent.draft') ?? [];
	assert.deepEqual(balanceAfter(pools, rows, MARCH), { monthly: 0, topup: 480, total: 480 });
});

test('a spend the member can’t afford is refused and writes nothing', () => {
	assert.equal(planSpend({ monthly: 30, topup: 10, total: 40 }, 41, MARCH, 'agent.draft'), null);
	assert.throws(() => planSpend({ monthly: 30, topup: 0, total: 30 }, 0, MARCH, 'agent.draft'), /positive whole number/);
	assert.throws(() => planSpend({ monthly: 30, topup: 0, total: 30 }, 2.5, MARCH, 'agent.draft'), /positive whole number/);
});

test('the database allows one grant and one expiry per month and one top-up per payment', () => {
	const migration = readFileSync('prisma/migrations/20261220120000_add_credit_ledger/migration.sql', 'utf8');
	assert.match(migration, /"creditledger_one_grant_unique" ON "creditledger"\("userdetailsid", "periodkey"\) WHERE "reason" = 'monthly_grant'/);
	assert.match(migration, /"creditledger_one_expire_unique" ON "creditledger"\("userdetailsid", "periodkey"\) WHERE "reason" = 'expire'/);
	assert.match(migration, /"creditledger_one_topup_unique" ON "creditledger"\("ref"\) WHERE "reason" = 'topup'/);
	const store = readFileSync('lib/credits/store.ts', 'utf8');
	assert.match(store, /pg_advisory_xact_lock/, 'grants and spends run under a per-member lock');
	assert.match(store, /skipDuplicates: true/, 'a repeat top-up or grant is skipped, not an error');
});

const session = (fields: Partial<Record<'mode' | 'payment_status', string>> & { metadata?: Record<string, string> } = {}) =>
	({
		id: 'cs_1',
		object: 'checkout.session',
		mode: fields.mode ?? 'payment',
		payment_status: fields.payment_status ?? 'paid',
		metadata: fields.metadata ?? { kind: 'credits', userdetailsid: '42', credits: '500' },
	}) as unknown as Stripe.Checkout.Session;

test('a paid top-up session becomes credits keyed by the session id', () => {
	assert.deepEqual(toCreditTopup(session()), { userdetailsid: 42, credits: CREDIT_TOPUP.credits, ref: 'cs_1' });
	assert.equal(toCreditTopup(session({ payment_status: 'unpaid' })), null);
	assert.equal(toCreditTopup(session({ mode: 'subscription' })), null);
	assert.equal(toCreditTopup(session({ metadata: { kind: 'credits', userdetailsid: '42', credits: '5000' } })), null, 'only the pack we sell');
	assert.equal(toCreditTopup(session({ metadata: { kind: 'credits', userdetailsid: 'x', credits: '500' } })), null);
	assert.equal(toCreditTopup(session({ metadata: {} })), null);
});

test('the top-up checkout is a one-time payment tagged with the member', async () => {
	const sessions: Stripe.Checkout.SessionCreateParams[] = [];
	const client: CheckoutClient = {
		customers: { create: async () => { throw new Error('a top-up never creates a customer'); } },
		checkout: { sessions: { create: async (params) => { sessions.push(params); return { url: 'https://checkout.stripe.test/t' }; } } },
	};
	const input = { userdetailsid: 42, email: 'a@b.test', priceId: 'price_credits', siteUrl: 'https://site.test' };

	assert.equal(await creditTopupSessionUrl({ ...input, customerId: 'cus_1' }, client), 'https://checkout.stripe.test/t');
	await creditTopupSessionUrl({ ...input, customerId: null }, client);
	const [withCustomer, withEmail] = sessions;
	assert.equal(withCustomer.mode, 'payment');
	assert.equal(withCustomer.customer, 'cus_1');
	assert.equal(withCustomer.customer_email, undefined);
	assert.deepEqual(withCustomer.metadata, { kind: 'credits', userdetailsid: '42', credits: '500' });
	assert.deepEqual(withCustomer.line_items, [{ price: 'price_credits', quantity: 1 }]);
	assert.equal(withEmail.customer_email, 'a@b.test');
	assert.equal(withEmail.customer, undefined);
});
