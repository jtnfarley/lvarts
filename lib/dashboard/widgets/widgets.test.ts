import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Prisma } from '@prisma/client';
import { WIDGETS } from '../widgets';
import { replaceWidget } from '../editLayout';
import { DEFAULT_LAYOUT } from '../defaultLayout';
import { eventsWindow, MONTH_EVENT_LIMIT, upcomingEventsQuery } from './upcomingEvents/load';
import { easternDayOfMonth, easternMonth, monthGrid, monthRange } from './upcomingEvents/month';
import { pagesQuery, peopleQuery } from './whoToFollow/load';
import { hasSuggestions, pickSuggestions } from './whoToFollow/pick';
import { emptyWidgetNote } from '../emptyWidgetNote';
import type { SuggestedPage, UpcomingEventsConfig } from '@/lib/models/dashboard';
import type UserDetails from '@/lib/models/userDetails';

const VIEWER = 77;
const NOW = new Date('2026-12-18T17:00:00Z');

// Collapses whitespace so assertions don't depend on the query's indentation.
const sqlText = (query: Prisma.Sql) => query.sql.replace(/\s+/g, ' ');

const eventsConfig = (overrides: Partial<UpcomingEventsConfig> = {}): UpcomingEventsConfig =>
	({ ...WIDGETS.upcomingEvents.defaultConfig, ...overrides });

const eventsSql = (overrides: Partial<UpcomingEventsConfig> = {}) => {
	const config = eventsConfig(overrides);
	return upcomingEventsQuery(VIEWER, config, eventsWindow(config, NOW).window);
};

// parseConfig

test('profile settings fall back field by field', () => {
	assert.deepEqual(WIDGETS.profile.parseConfig(undefined), { showBio: true, showPostCount: true, showLinks: true });
	assert.deepEqual(WIDGETS.profile.parseConfig({ showBio: false, showLinks: 'no', extra: 1 }), { showBio: false, showPostCount: true, showLinks: true });
});

test('upcoming events settings are checked and clamped', () => {
	assert.deepEqual(WIDGETS.upcomingEvents.parseConfig({
		source: 'mine', free: true, under20: 'yes', allAges: true,
		genres: ['rock', 'rock', 'not_a_genre', 'jazz', 'punk', 'folk'], view: 'month', count: 7, sql: 'x',
	}), { source: 'mine', free: true, under20: false, allAges: true, genres: ['rock', 'jazz', 'punk'], view: 'month', count: 7 });

	const defaults = WIDGETS.upcomingEvents.defaultConfig;
	assert.deepEqual(WIDGETS.upcomingEvents.parseConfig({ source: 'everyone', view: 'year', count: 11 }), defaults);
	assert.equal(WIDGETS.upcomingEvents.parseConfig({ count: 2 }).count, defaults.count);
	assert.equal(WIDGETS.upcomingEvents.parseConfig({ count: 4.5 }).count, defaults.count);
	assert.deepEqual(WIDGETS.upcomingEvents.parseConfig({ genres: 'rock' }).genres, []);
});

test('who to follow settings are checked and clamped', () => {
	assert.deepEqual(WIDGETS.whoToFollow.parseConfig({ suggest: 'pages', count: 6 }), { suggest: 'pages', count: 6 });
	assert.deepEqual(WIDGETS.whoToFollow.parseConfig({ suggest: 'robots', count: 7 }), WIDGETS.whoToFollow.defaultConfig);
	assert.deepEqual(WIDGETS.whoToFollow.parseConfig([]), WIDGETS.whoToFollow.defaultConfig);
});

test('your pages is in the library, not the default layout', () => {
	assert.ok(WIDGETS.yourPages.available());
	assert.ok(![...DEFAULT_LAYOUT.left, ...DEFAULT_LAYOUT.right].some((widget) => widget.key === 'yourPages'));
});

// Upcoming events query

test('every source hides private posts, other post types and blocked authors', () => {
	for (const source of ['all', 'mine', 'followedPages'] as const) {
		const text = sqlText(eventsSql({ source }));
		assert.match(text, /pt\.posttype = 'event'/);
		assert.match(text, /p\.privatepost IS NOT TRUE/);
		assert.match(text, /NOT EXISTS \( SELECT 1 FROM userblocks ub WHERE ub\.blockeruserdetailsid = \?/);
	}
});

test('source all adds no source condition', () => {
	const text = sqlText(eventsSql({ source: 'all' }));
	assert.doesNotMatch(text, /r\.status IS NOT NULL/);
	assert.doesNotMatch(text, /pagefollows/);
});

test('source mine keeps only events the viewer marked', () => {
	const query = eventsSql({ source: 'mine' });
	assert.match(sqlText(query), /LEFT JOIN eventrsvps r ON r\.eventid = ev\.id AND r\.userdetailsid = \?/);
	assert.match(sqlText(query), /AND r\.status IS NOT NULL/);
	assert.ok(query.values.includes(VIEWER));
});

test('source followedPages matches a followed page in the lineup or as the venue', () => {
	const text = sqlText(eventsSql({ source: 'followedPages' }));
	assert.match(text, /FROM eventlineup el JOIN pagefollows pf ON pf\.pageid = el\.pageid AND pf\.userdetailsid = \?/);
	assert.match(text, /FROM pages vp JOIN pagefollows pf ON pf\.pageid = vp\.id AND pf\.userdetailsid = \? WHERE vp\.venueid = ev\.venueid/);
});

test('filters and genres go into the query', () => {
	const query = eventsSql({ free: true, under20: true, allAges: true, genres: ['rock', 'jazz'] });
	const text = sqlText(query);
	assert.match(text, /ev\.pricetype = 'free'/);
	assert.match(text, /ev\.pricemin < 2000/);
	assert.match(text, /ev\.agepolicy = 'all_ages'/);
	assert.match(text, /ev\.genres && \?::text\[\]/);
	assert.ok(query.values.some((value) => Array.isArray(value) && value.join() === 'rock,jazz'));

	assert.doesNotMatch(sqlText(eventsSql()), /pricetype = 'free'|pricemin < 2000|agepolicy = 'all_ages'|ev\.genres &&/);
});

test('the list view starts now and stops at count', () => {
	const { window, month } = eventsWindow(eventsConfig({ count: 7 }), NOW);
	assert.deepEqual(window, { startsAt: NOW, endsAt: null, limit: 7 });
	assert.equal(month, null);
	const query = upcomingEventsQuery(VIEWER, eventsConfig({ count: 7 }), window);
	assert.doesNotMatch(sqlText(query), /ev\.eventdate < \?/);
	assert.equal(query.values.at(-1), 7);
});

test('the month view covers the whole Eastern month', () => {
	const { window, month } = eventsWindow(eventsConfig({ view: 'month' }), NOW);
	assert.deepEqual(month, { year: 2026, month: 12 });
	assert.equal(window.startsAt.toISOString(), '2026-12-01T05:00:00.000Z');
	assert.equal(window.endsAt?.toISOString(), '2027-01-01T05:00:00.000Z');
	assert.equal(window.limit, MONTH_EVENT_LIMIT);
	assert.match(sqlText(upcomingEventsQuery(VIEWER, eventsConfig({ view: 'month' }), window)), /ev\.eventdate >= \? AND ev\.eventdate < \?/);
});

test('month helpers handle time zones and DST', () => {
	// 02:00 UTC on Jan 1 is still Dec 31 in Eastern time.
	assert.deepEqual(easternMonth(new Date('2027-01-01T02:00:00Z')), { year: 2026, month: 12 });
	const march = monthRange({ year: 2026, month: 3 });
	assert.equal(march.startsAt.toISOString(), '2026-03-01T05:00:00.000Z');
	assert.equal(march.endsAt.toISOString(), '2026-04-01T04:00:00.000Z');
	assert.equal(easternDayOfMonth(new Date('2026-12-19T03:30:00Z')), 18);
});

test('the month grid starts on Sunday and pads to whole weeks', () => {
	// December 2026 starts on a Tuesday and has 31 days.
	const weeks = monthGrid({ year: 2026, month: 12 });
	assert.deepEqual(weeks[0], [null, null, 1, 2, 3, 4, 5]);
	assert.deepEqual(weeks.at(-1), [27, 28, 29, 30, 31, null, null]);
	assert.equal(weeks.length, 5);
	assert.equal(monthGrid({ year: 2027, month: 2 }).flat().filter((day) => day !== null).length, 28);
});

// Who to follow

test('people suggestions skip the viewer, followed, blocked either way and unfinished profiles', () => {
	const query = peopleQuery(VIEWER);
	const text = sqlText(query);
	assert.match(text, /ud\.id <> \?/);
	assert.match(text, /ud\.handle IS NOT NULL AND ud\.handle <> ''/);
	assert.match(text, /ud\.suspended IS NOT TRUE/);
	assert.match(text, /NOT EXISTS \(SELECT 1 FROM followers f WHERE f\.userdetailsid = \? AND f\.followinguserdetailsid = ud\.id\)/);
	assert.match(text, /\(ub\.blockeruserdetailsid = \? AND ub\.blockeduserdetailsid = ud\.id\) OR \(ub\.blockeruserdetailsid = ud\.id AND ub\.blockeduserdetailsid = \?\)/);
	assert.ok(query.values.every((value) => value === VIEWER || typeof value === 'number'));
});

test('page suggestions skip placeholders, followed, managed and blocked owners', () => {
	const text = sqlText(pagesQuery(VIEWER));
	assert.match(text, /pg\.claimed = true/);
	assert.match(text, /FROM pagefollows pf WHERE pf\.pageid = pg\.id AND pf\.userdetailsid = \?/);
	assert.match(text, /FROM pagemanagers pm WHERE pm\.pageid = pg\.id AND pm\.userdetailsid = \?/);
	assert.match(text, /JOIN userblocks ub ON ub\.blockeduserdetailsid = pm\.userdetailsid AND ub\.blockeruserdetailsid = \? WHERE pm\.pageid = pg\.id AND pm\.role = 'owner'/);
});

const person = (id: number): UserDetails => ({ id, userid: id, createdat: NOW, handle: `p${id}` });
const page = (id: number): SuggestedPage => ({ id, handle: `pg${id}`, name: `Page ${id}`, type: 'musician', avatar: null, genres: [], mediums: [] });
const ids = (rows: ReturnType<typeof pickSuggestions>) => rows.map((row) => (row.kind === 'person' ? `u${row.person.id}` : `g${row.page.id}`));

test('suggestions split between people and pages, filling in when one runs short', () => {
	const people = [1, 2, 3, 4, 5].map(person);
	const pages = [1, 2, 3, 4].map(page);
	assert.deepEqual(ids(pickSuggestions(people, pages, 'both', 5)), ['u1', 'u2', 'u3', 'g1', 'g2']);
	assert.deepEqual(ids(pickSuggestions(people, pages, 'people', 3)), ['u1', 'u2', 'u3']);
	assert.deepEqual(ids(pickSuggestions(people, pages, 'pages', 6)), ['g1', 'g2', 'g3', 'g4']);
	assert.deepEqual(ids(pickSuggestions([person(1)], pages, 'both', 4)), ['u1', 'g1', 'g2', 'g3']);
	assert.deepEqual(ids(pickSuggestions(people, [], 'both', 4)), ['u1', 'u2', 'u3', 'u4']);
});

test('Who to follow is hidden only when there are no people and no pages to suggest', () => {
	assert.equal(hasSuggestions({ people: [], pages: [] }), false);
	assert.equal(hasSuggestions({ people: [person(1)], pages: [] }), true);
	assert.equal(hasSuggestions({ people: [], pages: [page(1)] }), true);

	const config = WIDGETS.whoToFollow.defaultConfig;
	assert.match(emptyWidgetNote({ key: 'whoToFollow', config, data: { people: [], pages: [] } }) ?? '', /no one new to suggest/);
	assert.equal(emptyWidgetNote({ key: 'whoToFollow', config, data: { people: [person(1)], pages: [] } }), null);
});

// Editor

test('changing a widget\'s settings keeps its place', () => {
	const config = { ...WIDGETS.upcomingEvents.defaultConfig, view: 'month' as const };
	const layout = replaceWidget(DEFAULT_LAYOUT, { key: 'upcomingEvents', config });
	assert.deepEqual(layout.right.map((widget) => widget.key), ['weather', 'upcomingEvents', 'whoToFollow']);
	assert.equal(layout.right[1].config, config);
	assert.equal(DEFAULT_LAYOUT.right[1].config, WIDGETS.upcomingEvents.defaultConfig, 'the original layout is unchanged');
});
