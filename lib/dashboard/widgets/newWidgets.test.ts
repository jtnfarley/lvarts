import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Prisma } from '@prisma/client';
import { WIDGETS } from '../widgets';
import { buildIcs, foldLine, includeStatuses, type FeedEvent } from '@/lib/calendar/ics';
import { feedUrl, hashFeedToken, newFeedToken, tokenFromPath } from '@/lib/calendar/feedToken';
import { diffEvent, diffLineup, type EventSnapshot } from '@/lib/events/eventChanges';
import { headsUpQuery, headsUpSince } from './headsUp/load';
import { radioToLiveQuery } from './radioToLive/load';
import { nextUpQuery } from './nextUp/load';
import { countdownText, directionsUrl } from './nextUp/countdown';
import { likedArtQuery, toLikedArtItem } from './likedArt/load';

const VIEWER = 77;
const NOW = new Date('2026-12-18T17:00:00Z');
const SITE = 'https://www.lvartandmusic.com';

const sqlText = (query: Prisma.Sql) => query.sql.replace(/\s+/g, ' ');

// Config parsing

test('new widget settings fall back to their defaults', () => {
	assert.deepEqual(WIDGETS.myCalendar.parseConfig({ include: 'going', count: 8 }), { include: 'going', count: 8 });
	assert.deepEqual(WIDGETS.myCalendar.parseConfig({ include: 'everything', count: 50 }), WIDGETS.myCalendar.defaultConfig);
	assert.deepEqual(WIDGETS.likedArt.parseConfig({ medium: 'painting', count: 9 }), { medium: 'painting', count: 9 });
	assert.deepEqual(WIDGETS.likedArt.parseConfig({ medium: 'sculpting clay', count: 7 }), WIDGETS.likedArt.defaultConfig);
	assert.deepEqual(WIDGETS.radioToLive.parseConfig({ withinDays: 90 }), { withinDays: 90 });
	assert.deepEqual(WIDGETS.radioToLive.parseConfig({ withinDays: 45 }), WIDGETS.radioToLive.defaultConfig);
	assert.deepEqual(WIDGETS.headsUp.parseConfig({ dismissedBefore: '2026-12-01T00:00:00Z' }), { dismissedBefore: '2026-12-01T00:00:00.000Z' });
	assert.deepEqual(WIDGETS.headsUp.parseConfig({ dismissedBefore: 'yesterday-ish' }), { dismissedBefore: null });
	assert.deepEqual(WIDGETS.nextUp.parseConfig({ anything: 1 }), {});
});

test('radio to live stays out of the library until lineups are switched on', () => {
	assert.equal(WIDGETS.radioToLive.available(), false);
});

// Calendar feed

const feedEvent = (overrides: Partial<FeedEvent> = {}): FeedEvent => ({
	eventId: 5, postId: 50, eventName: 'Doom Night', eventDate: new Date('2027-01-10T01:00:00Z'), venueName: 'Ice House', status: 'going', ...overrides,
});

test('the feed is a valid calendar with one event per mark', () => {
	const ics = buildIcs([feedEvent(), feedEvent({ eventId: 6, postId: 60, status: 'interested', eventName: 'Folk; songs, too' })], { siteUrl: SITE, now: NOW });
	assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
	assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
	assert.doesNotMatch(ics.replace(/\r\n/g, ''), /\n/, 'every line ends in CRLF');
	assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
	assert.match(ics, /UID:event-5@lvartandmusic\.com/);
	assert.match(ics, /DTSTAMP:20261218T170000Z/);
	assert.match(ics, /DTSTART:20270110T010000Z\r\nDTEND:20270110T030000Z/);
	assert.match(ics, /SUMMARY:Doom Night\r\n/);
	assert.match(ics, /SUMMARY:Folk\\; songs\\, too \(interested\)/);
	assert.match(ics, /LOCATION:Ice House/);
	assert.match(ics, /URL:https:\/\/www\.lvartandmusic\.com\/post\/50/);
});

test('an event with no time becomes an all-day event on its Eastern date', () => {
	// Midnight Eastern on Jan 10 is 05:00 UTC.
	const ics = buildIcs([feedEvent({ eventDate: new Date('2027-01-10T05:00:00Z') })], { siteUrl: SITE, now: NOW });
	assert.match(ics, /DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270111/);
});

test('long lines fold at 75 bytes without splitting a character', () => {
	const line = `SUMMARY:${'Ünïcödé '.repeat(30)}`;
	const folded = foldLine(line);
	const encoder = new TextEncoder();
	for (const piece of folded.split('\r\n')) assert.ok(encoder.encode(piece).length <= 75, piece);
	assert.equal(folded.replace(/\r\n /g, ''), line);
	assert.equal(foldLine('SHORT:line'), 'SHORT:line');
});

test('the feed honors Going only', () => {
	const events = [feedEvent(), feedEvent({ eventId: 6, status: 'interested' })];
	assert.deepEqual(includeStatuses(events, 'going').map((event) => event.eventId), [5]);
	assert.deepEqual(includeStatuses(events, 'both').map((event) => event.eventId), [5, 6]);
});

test('feed tokens are random, hashed, and read from the path', () => {
	const token = newFeedToken();
	assert.match(token, /^[A-Za-z0-9_-]{43}$/);
	assert.notEqual(newFeedToken(), token);
	assert.match(hashFeedToken(token), /^[0-9a-f]{64}$/);
	assert.equal(hashFeedToken(token), hashFeedToken(token));
	assert.equal(tokenFromPath(`${token}.ics`), token);
	assert.equal(tokenFromPath(token), token);
	assert.equal(tokenFromPath('short.ics'), null);
	assert.equal(tokenFromPath(`${token.slice(0, 42)}/.ics`), null);
	assert.equal(feedUrl(SITE, token), `${SITE}/api/calendar/${token}.ics`);
});

// Event changes

const snapshot = (overrides: Partial<EventSnapshot> = {}): EventSnapshot => ({
	eventdate: new Date('2027-01-10T01:00:00Z'), venueid: 1, venuename: 'Ice House',
	pricetype: 'fixed', pricemin: 1000, pricemax: null, soldout: false, ...overrides,
});

test('a no-op edit records nothing', () => {
	assert.deepEqual(diffEvent(snapshot(), snapshot({ eventdate: new Date('2027-01-10T01:00:00Z') })), []);
});

test('each tracked field is recorded', () => {
	assert.deepEqual(diffEvent(snapshot(), snapshot({ soldout: true })), [{ field: 'soldout', oldvalue: 'On sale', newvalue: 'Sold out' }]);
	assert.deepEqual(diffEvent(snapshot(), snapshot({ pricemin: 1500 })), [{ field: 'price', oldvalue: '$10', newvalue: '$15' }]);
	assert.deepEqual(diffEvent(snapshot({ pricetype: null, pricemin: null }), snapshot()), [{ field: 'price', oldvalue: null, newvalue: '$10' }]);
	assert.deepEqual(diffEvent(snapshot(), snapshot({ eventdate: new Date('2027-01-10T02:00:00Z') })),
		[{ field: 'starttime', oldvalue: '2027-01-10T01:00:00.000Z', newvalue: '2027-01-10T02:00:00.000Z' }]);
	assert.deepEqual(diffEvent(snapshot(), snapshot({ venueid: 2, venuename: 'Godfrey Daniels' })),
		[{ field: 'venue', oldvalue: 'Ice House', newvalue: 'Godfrey Daniels' }]);
	assert.equal(diffEvent(snapshot(), snapshot({ soldout: true, pricemin: 2000, venueid: 3 })).length, 3);
});

test('only lineup additions are recorded', () => {
	assert.deepEqual(diffLineup([1], [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }]), { field: 'lineup', oldvalue: null, newvalue: 'B, C' });
	assert.equal(diffLineup([1, 2], [{ id: 1, name: 'A' }]), null);
	assert.equal(diffLineup([1], [{ id: 1, name: 'A' }]), null);
});

// Heads up

test('heads up looks back 14 days, or to the last Dismiss all if later', () => {
	assert.equal(headsUpSince({ dismissedBefore: null }, NOW).toISOString(), '2026-12-04T17:00:00.000Z');
	assert.equal(headsUpSince({ dismissedBefore: '2026-12-15T00:00:00.000Z' }, NOW).toISOString(), '2026-12-15T00:00:00.000Z');
	assert.equal(headsUpSince({ dismissedBefore: '2026-11-01T00:00:00.000Z' }, NOW).toISOString(), '2026-12-04T17:00:00.000Z');
});

test('heads up shows only changes after the viewer marked the event', () => {
	const since = headsUpSince({ dismissedBefore: null }, NOW);
	const query = headsUpQuery(VIEWER, since, NOW);
	const text = sqlText(query);
	assert.match(text, /JOIN eventrsvps r ON r\.eventid = c\.eventid AND r\.userdetailsid = \? AND c\.createdat > r\.createdat/);
	assert.match(text, /WHERE c\.createdat > \? AND ev\.eventdate >= \?/);
	assert.ok(query.values.includes(since));
	assert.match(text, /ept\.posttype = 'event' AND ep\.privatepost IS NOT TRUE AND NOT EXISTS \( SELECT 1 FROM userblocks ub/);
});

// Radio to live

test('radio to live joins radio hearts to the lineup within the window', () => {
	const until = new Date('2027-02-16T17:00:00Z');
	const query = radioToLiveQuery(VIEWER, NOW, until);
	const text = sqlText(query);
	assert.match(text, /pl\.source = 'radio' AND hpt\.posttype = 'audio' AND hp\.pageid IS NOT NULL/);
	assert.match(text, /JOIN eventlineup el ON el\.pageid = pg\.id/);
	assert.match(text, /WHERE ev\.eventdate >= \? AND ev\.eventdate < \?/);
	assert.ok(query.values.includes(until));
	assert.match(text, /pm\.role = 'owner'/);
});

// Next up

test('next up picks the soonest Going event and ignores Interested', () => {
	const text = sqlText(nextUpQuery(VIEWER, NOW));
	assert.match(text, /r\.status = 'going'/);
	assert.doesNotMatch(text, /interested/);
	assert.match(text, /ev\.eventdate > \? ORDER BY ev\.eventdate, ev\.id LIMIT 1/);
});

test('the countdown reads naturally', () => {
	assert.equal(countdownText(new Date('2026-12-20T20:30:00Z'), NOW), 'in 2 days, 3 hours');
	assert.equal(countdownText(new Date('2026-12-19T17:00:00Z'), NOW), 'in 1 day');
	assert.equal(countdownText(new Date('2026-12-18T18:05:00Z'), NOW), 'in 1 hour, 5 minutes');
	assert.equal(countdownText(new Date('2026-12-18T17:00:20Z'), NOW), 'in 1 minute');
	assert.equal(countdownText(new Date('2026-12-18T16:00:00Z'), NOW), 'Starting now');
});

test('directions go to the venue by name and address', () => {
	assert.equal(directionsUrl('Ice House', '56 River St, Bethlehem'), 'https://www.google.com/maps/dir/?api=1&destination=Ice%20House%2C%2056%20River%20St%2C%20Bethlehem');
	assert.equal(directionsUrl(null, null), null);
});

// Liked art

test('liked art hides private, rejected and blocked posts and keeps images only', () => {
	const text = sqlText(likedArtQuery(VIEWER, { medium: 'all', count: 6 }));
	assert.match(text, /p\.privatepost IS NOT TRUE/);
	assert.match(text, /pt\.posttype NOT IN \('zine_rejected', 'event_import_rejected'\)/);
	assert.match(text, /ft\.filetype LIKE 'image\/%'/);
	assert.match(text, /\) author ON NOT EXISTS \( SELECT 1 FROM userblocks ub WHERE ub\.blockeruserdetailsid = \? AND ub\.blockeduserdetailsid = author\.id \)/);
	assert.match(text, /WHERE userdetailsid = \? GROUP BY postid/);
	assert.match(text, /ORDER BY liked\.likeid DESC LIMIT \?/);
	assert.doesNotMatch(text, /ANY\(pg\.mediums\)/);
});

test('liked art filters by the page medium when one is chosen', () => {
	const query = likedArtQuery(VIEWER, { medium: 'painting', count: 9 });
	assert.match(sqlText(query), /AND \? = ANY\(pg\.mediums\)/);
	assert.ok(query.values.includes('painting'));
	assert.equal(query.values.at(-1), 9);
});

test('liked art credits the page, else the author', () => {
	const base = { postId: 1, postfile: 'a.webp', userdir: 'dir', displayname: 'Ann', handle: 'ann', pagename: null, pagehandle: null };
	assert.deepEqual(toLikedArtItem(base)[0].credit, { kind: 'member', name: 'Ann', handle: 'ann' });
	assert.deepEqual(toLikedArtItem({ ...base, pagename: 'Ann Paints', pagehandle: 'annpaints' })[0].credit, { kind: 'page', name: 'Ann Paints', handle: 'annpaints' });
	assert.match(toLikedArtItem(base)[0].imageUrl, /\/dir\/a\.webp$/);
	assert.deepEqual(toLikedArtItem({ ...base, userdir: null }), []);
});
