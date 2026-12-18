import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '@prisma/client';
import type { PlanKey, QuotaKind, SubscriptionState } from '@/lib/models/plans';
import { PLANS, isPlanKey } from './plans';
import { resolvePlan } from './resolve';
import { decideQuota, effectiveLimit, newPostQuotaKind, planLimit, usageQuery, zineMonthStart } from './quota';
import { isQuotaError, quotaMessage } from './quotaMessage';
import { allowedPostPageId } from '@/lib/pages/postAsPage';

const NOW = new Date('2027-03-15T12:00:00Z');
const LATER = new Date('2027-03-16T12:00:00Z');
const EARLIER = new Date('2027-03-14T12:00:00Z');

const subscription = (fields: Partial<SubscriptionState>): SubscriptionState => ({ plan: 'artist', status: 'active', graceuntil: null, compuntil: null, ...fields });

test('resolvePlan decision table', () => {
	const cases: [string, SubscriptionState | null, PlanKey][] = [
		['no row', null, 'free'],
		['active', subscription({}), 'artist'],
		['trialing', subscription({ status: 'trialing', plan: 'supporter' }), 'supporter'],
		['past_due in grace', subscription({ status: 'past_due', graceuntil: LATER }), 'artist'],
		['past_due at the grace boundary', subscription({ status: 'past_due', graceuntil: NOW }), 'free'],
		['past_due after grace', subscription({ status: 'past_due', graceuntil: EARLIER }), 'free'],
		['past_due without a grace date', subscription({ status: 'past_due' }), 'free'],
		['canceled', subscription({ status: 'canceled' }), 'free'],
		['comp running', subscription({ status: 'comp', plan: 'venue', compuntil: LATER }), 'venue'],
		['comp expired', subscription({ status: 'comp', compuntil: EARLIER }), 'free'],
		['comp without an end', subscription({ status: 'comp' }), 'free'],
		['unknown plan', subscription({ plan: 'platinum' }), 'free'],
		['unknown status', subscription({ status: 'paused' }), 'free'],
	];
	for (const [label, row, expected] of cases) assert.equal(resolvePlan(row, NOW), expected, label);
});

test('the registry has the spec’s limits', () => {
	assert.deepEqual(Object.keys(PLANS), ['free', 'supporter', 'artist', 'venue']);
	const table: Record<QuotaKind, (number | null)[]> = {
		page: [1, 1, 3, 5],
		manager: [3, 3, 10, 25],
		audio: [5, 5, 50, 50],
		art: [5, 10, 150, 150],
		zine: [5, 10, null, null],
	};
	for (const [kind, limits] of Object.entries(table) as [QuotaKind, (number | null)[]][]) {
		assert.deepEqual((['free', 'supporter', 'artist', 'venue'] as const).map((plan) => planLimit(plan, kind)), limits, kind);
	}
	assert.deepEqual(Object.values(PLANS).map((plan) => [plan.priceMonthlyCents, plan.priceYearlyCents]), [[0, 0], [300, 3000], [800, 8000], [2000, 20000]]);
	assert.ok(isPlanKey('venue'));
	assert.ok(!isPlanKey('toString'), 'inherited keys are not plans');
});

test('quota allows below the limit and refuses at and over it, for every plan and kind', () => {
	for (const planKey of Object.keys(PLANS) as PlanKey[]) {
		for (const kind of ['page', 'manager', 'audio', 'art', 'zine'] as QuotaKind[]) {
			const limit = planLimit(planKey, kind);
			if (limit === null) {
				assert.ok(decideQuota(kind, planKey, 10_000, null).check.allowed, `${planKey} ${kind} unlimited`);
				continue;
			}
			assert.ok(decideQuota(kind, planKey, limit - 1, null).check.allowed, `${planKey} ${kind} under`);
			assert.ok(!decideQuota(kind, planKey, limit, null).check.allowed, `${planKey} ${kind} at`);
			assert.ok(!decideQuota(kind, planKey, limit + 3, null).check.allowed, `${planKey} ${kind} over`);
		}
	}
	const refused = decideQuota('audio', 'free', 5, null).check;
	assert.deepEqual(refused, { allowed: false, kind: 'audio', used: 5, limit: 5, planKey: 'free', planName: 'Free' });
});

test('a grandfathered count raises the limit until the member is back within the plan', () => {
	assert.deepEqual(effectiveLimit(5, 20, 12), { limit: 20, clearOverride: false });
	assert.deepEqual(effectiveLimit(5, 20, 20), { limit: 20, clearOverride: false });
	assert.ok(decideQuota('art', 'free', 19, 20).check.allowed, 'room up to the launch count');
	assert.ok(!decideQuota('art', 'free', 20, 20).check.allowed, 'but no more');

	// Deleted down to the plan's limit: the override is cleared and the plan governs from now on.
	assert.deepEqual(effectiveLimit(5, 20, 5), { limit: 5, clearOverride: true });
	assert.deepEqual(effectiveLimit(5, 20, 2), { limit: 5, clearOverride: true });
	assert.deepEqual(effectiveLimit(5, null, 12), { limit: 5, clearOverride: false });
	assert.deepEqual(effectiveLimit(null, 20, 12), { limit: null, clearOverride: false });
	assert.deepEqual(effectiveLimit(150, 20, 30), { limit: 150, clearOverride: true }, 'a bigger plan makes the override unnecessary');
});

test('only new audio, art and zine posts use a quota', () => {
	const audio = { posttype: 'post', trackname: 'Song', postfile: 'song.mp3' };
	assert.equal(newPostQuotaKind(audio, null), 'audio');
	assert.equal(newPostQuotaKind({ posttype: 'zine', content: 'A poem' } as never, null), 'zine');
	assert.equal(newPostQuotaKind({ posttype: 'post', postfiles: ['a.webp', 'b.webp'], isgalleryfile: true }, null), 'art');
	assert.equal(newPostQuotaKind({ posttype: 'post', postfile: 'a.webp', isgalleryfile: true }, null), 'art');
	assert.equal(newPostQuotaKind({ posttype: 'post', postfiles: ['a.webp'] }, 'visual_artist'), 'art', 'any image post as a visual artist page');

	assert.equal(newPostQuotaKind({ posttype: 'post', postfiles: ['a.webp'] }, null), null, 'a photo in an ordinary post');
	assert.equal(newPostQuotaKind({ posttype: 'post', postfiles: ['a.webp'] }, 'musician'), null);
	assert.equal(newPostQuotaKind({ posttype: 'post', postfiles: [], isgalleryfile: true }, null), null, 'gallery box with no image');
	assert.equal(newPostQuotaKind({ posttype: 'post' }, null), null, 'ordinary post');
	assert.equal(newPostQuotaKind({ posttype: 'event', postfile: 'flyer.webp', isgalleryfile: true }, 'visual_artist'), null, 'events are never limited');
	assert.equal(newPostQuotaKind({ posttype: 'comment', postfile: 'a.webp', isgalleryfile: true }, null), null);
	assert.equal(newPostQuotaKind({ ...audio, id: 7 }, null), null, 'edits are never limited');
	assert.equal(newPostQuotaKind({ id: 7, posttype: 'zine' }, null), null);
});

test('a forged page id falls back to the member, so the quota is the member’s', async () => {
	const managesNothing = async () => false;
	assert.equal(await allowedPostPageId(99, undefined, managesNothing), null);
});

test('zine months start at midnight Eastern on the 1st', () => {
	assert.equal(zineMonthStart(new Date('2027-02-01T04:30:00Z')).toISOString(), '2027-01-01T05:00:00.000Z', 'still January 31 in Allentown');
	assert.equal(zineMonthStart(new Date('2027-02-01T05:00:00Z')).toISOString(), '2027-02-01T05:00:00.000Z');
	assert.equal(zineMonthStart(new Date('2027-07-20T12:00:00Z')).toISOString(), '2027-07-01T04:00:00.000Z', 'daylight time');
});

const sqlText = (query: Prisma.Sql) => query.sql.replace(/\s+/g, ' ');

test('post counts cover the holder’s own posts and posts made as pages they own', () => {
	const query = usageQuery('audio', 42, { now: NOW });
	const text = sqlText(query);
	assert.match(text, /owner\.role = 'owner' AND owner\.userdetailsid = \?/, 'page posts count against the page owner');
	assert.match(text, /p\.pageid IS NULL AND \( SELECT ut\.userdetailsid FROM usertoposts ut WHERE ut\.postid = p\.id ORDER BY ut\.id LIMIT 1 \) = \?/, 'other posts against their author');
	assert.match(text, /audiotracks/);
	assert.doesNotMatch(text, /privatepost/, 'private posts still count');
	assert.deepEqual(query.values, [42, 42]);
});

test('art counts gallery posts and image posts as visual artist pages, never audio', () => {
	const text = sqlText(usageQuery('art', 42, { now: NOW }));
	assert.match(text, /pt\.posttype = 'post'/);
	assert.match(text, /p\.isgalleryfile IS TRUE OR EXISTS \(SELECT 1 FROM pages pg WHERE pg\.id = p\.pageid AND pg\.type = 'visual_artist'\)/);
	assert.match(text, /NOT EXISTS \(SELECT 1 FROM audiotracks/);
});

test('zine counts start at this month', () => {
	const query = usageQuery('zine', 42, { now: NOW });
	assert.match(sqlText(query), /pt\.posttype = 'zine' AND p\.createdat >= \?/);
	assert.equal((query.values[2] as Date).toISOString(), '2027-03-01T05:00:00.000Z');
});

test('pages count only where the member is owner, so placeholder pages count against no one', () => {
	const pages = usageQuery('page', 42, { now: NOW });
	assert.match(sqlText(pages), /FROM pagemanagers WHERE userdetailsid = \? AND role = 'owner'/);
	const managers = usageQuery('manager', 42, { pageId: 9, now: NOW });
	assert.match(sqlText(managers), /WHERE pageid = \? AND role = 'manager'/);
	assert.deepEqual(managers.values, [9]);
});

test('blocked actions read as a sentence', () => {
	assert.equal(quotaMessage({ kind: 'audio', used: 5, limit: 5, planName: 'Free' }), "You've used 5 of 5 tracks on Free. Upgrade for more.");
	assert.ok(isQuotaError({ error: 'quota', kind: 'art', used: 5, limit: 5, planName: 'Free' }));
	assert.ok(!isQuotaError({ id: 3 }));
	assert.ok(!isQuotaError(null));
});
