import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { WIDGETS } from '@/lib/dashboard/widgets';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { DEFAULT_LAYOUT } from '@/lib/dashboard/defaultLayout';
import { planStats } from './adminStats';
import { addMonths, compRowData, decideCompReminder, foundingGrant, parseCompGrant } from './comp';
import { remainingMessage } from './quotaMessage';
import { resolvePlan } from './resolve';

const NOW = new Date('2027-03-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(NOW.getTime() + days * DAY);

test('a comp grant needs a paid plan, an admin reason and a future last day', () => {
	const parsed = parseCompGrant({ plan: 'artist', until: '2027-06-15', reason: 'hardship' }, NOW);
	assert.ok(parsed.ok);
	assert.equal(parsed.grant.plan, 'artist');
	assert.equal(parsed.grant.reason, 'hardship');
	assert.equal(parsed.grant.compuntil.toISOString(), '2027-06-16T04:00:00.000Z', 'through the end of that day, Eastern');

	assert.ok(parseCompGrant({ plan: 'venue', until: '2027-03-15', reason: 'admin' }, NOW).ok, 'today is allowed');
	const refusals: [unknown, unknown, unknown][] = [
		['free', '2027-06-15', 'admin'],
		['platinum', '2027-06-15', 'admin'],
		['artist', '2027-06-15', 'founding'],
		['artist', '2027-03-14', 'admin'],
		['artist', '06/15/2027', 'admin'],
		['artist', '2027-13-01', 'admin'],
		['artist', null, 'admin'],
	];
	for (const [plan, until, reason] of refusals) {
		assert.ok(!parseCompGrant({ plan, until, reason }, NOW).ok, `${plan} ${until} ${reason}`);
	}
});

test('a grant is a comp row, which wins until it ends', () => {
	const grant = { plan: 'artist' as const, compuntil: at(30), reason: 'admin' as const };
	const row = { ...compRowData(grant), graceuntil: null };
	assert.equal(row.status, 'comp');
	assert.equal(row.interval, null);
	assert.equal(resolvePlan(row, NOW), 'artist');
	assert.equal(resolvePlan(row, at(31)), 'free', 'an expired grant is Free');
	// endComp sets status canceled.
	assert.equal(resolvePlan({ ...row, status: 'canceled', compuntil: NOW }, NOW), 'free');
});

test('founding members get Artist for 3 months unless they pay or have a longer grant', () => {
	const fresh = foundingGrant(null, NOW);
	assert.ok(typeof fresh === 'object');
	assert.deepEqual(fresh, { plan: 'artist', compuntil: addMonths(NOW, 3), reason: 'founding' });
	assert.equal(fresh.compuntil.toISOString(), '2027-06-15T12:00:00.000Z');

	assert.equal(foundingGrant({ status: 'active', stripesubscriptionid: 'sub_1', compuntil: null }, NOW), 'paying');
	assert.equal(foundingGrant({ status: 'comp', stripesubscriptionid: null, compuntil: at(200) }, NOW), 'has_grant');
	assert.equal(typeof foundingGrant({ status: 'comp', stripesubscriptionid: null, compuntil: at(10) }, NOW), 'object', 'a shorter grant is extended');
	assert.equal(typeof foundingGrant({ status: 'canceled', stripesubscriptionid: 'sub_1', compuntil: null }, NOW), 'object', 'a canceled subscription is not paying');
});

test('the founding script only picks page owners who are not founding members yet', () => {
	const script = readFileSync('scripts/grantFoundingMembers.ts', 'utf8');
	assert.match(script, /foundingmember: false, pagemanagers: \{ some: \{ role: 'owner' \} \}/);
});

test('one reminder a week before a grant ends', () => {
	assert.ok(decideCompReminder({ status: 'comp', compuntil: at(7), compremindedat: null }, NOW));
	assert.ok(decideCompReminder({ status: 'comp', compuntil: at(1), compremindedat: null }, NOW));
	assert.ok(!decideCompReminder({ status: 'comp', compuntil: at(8), compremindedat: null }, NOW), 'too early');
	assert.ok(!decideCompReminder({ status: 'comp', compuntil: at(3), compremindedat: at(-4) }, NOW), 'already reminded');
	assert.ok(!decideCompReminder({ status: 'comp', compuntil: at(-1), compremindedat: null }, NOW), 'already ended');
	assert.ok(!decideCompReminder({ status: 'active', compuntil: at(3), compremindedat: null }, NOW), 'a paid plan replaced it');
});

test('hardship requests allow one open request per member', () => {
	const migration = readFileSync('prisma/migrations/20261219140000_add_plan_admin/migration.sql', 'utf8');
	assert.match(migration, /CREATE UNIQUE INDEX "hardshiprequests_one_open_unique" ON "hardshiprequests"\("userdetailsid"\) WHERE "status" = 'open';/);
});

test('admin stats count members per plan and estimate monthly revenue', () => {
	const rows = [
		{ plan: 'artist', status: 'active', interval: 'month', graceuntil: null, compuntil: null },
		{ plan: 'venue', status: 'active', interval: 'year', graceuntil: null, compuntil: null },
		{ plan: 'supporter', status: 'past_due', interval: 'month', graceuntil: at(3), compuntil: null },
		{ plan: 'artist', status: 'comp', interval: null, graceuntil: null, compuntil: at(30) },
		{ plan: 'artist', status: 'canceled', interval: 'month', graceuntil: null, compuntil: null },
	];
	const stats = planStats(rows, 10, NOW);
	assert.deepEqual(stats.byPlan, { free: 6, supporter: 1, artist: 2, venue: 1 });
	assert.deepEqual(stats.byStatus, { active: 2, past_due: 1, comp: 1, canceled: 1 });
	assert.equal(stats.mrrCents, 800 + Math.round(20000 / 12) + 300);
});

test('forms say how many are left before the member starts', () => {
	assert.equal(remainingMessage({ kind: 'audio', used: 2, limit: 5, planName: 'Free' }), '3 of 5 tracks left on Free.');
	assert.equal(remainingMessage({ kind: 'page', used: 1, limit: 1, planName: 'Free' }), "You've used 1 of 1 pages on Free.");
	assert.equal(remainingMessage({ kind: 'zine', used: 40, limit: null, planName: 'Artist' }), null);
});

test('the plan usage widget is in the library only while memberships show, never in the default layout', () => {
	assert.equal(WIDGETS.planUsage.title, 'Your plan');
	assert.equal(WIDGETS.planUsage.available(), SHOW_MEMBERSHIPS);
	assert.deepEqual(WIDGETS.planUsage.parseConfig({ anything: 1 }), {});
	const placed = [...DEFAULT_LAYOUT.left, ...DEFAULT_LAYOUT.right].map((widget) => widget.key);
	assert.ok(!placed.includes('planUsage'));
});
