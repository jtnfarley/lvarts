import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { toEasternIso } from '../eastern';
import { createCivicAdapter, parseShowPage, showLinks } from './civic';

const fixtureDir = path.join(__dirname, '..', '__fixtures__');
const readFixture = (name: string): string => readFileSync(path.join(fixtureDir, `civic-${name}.html`), 'utf8');

// Fixtures were saved on December 14, 2026.
const NOW = new Date('2026-12-14T12:00:00Z');
const noReport = (message: string): void => assert.fail(message);
const startsOf = (name: string, now = NOW): string[] => parseShowPage(readFixture(name), now, noReport).startTimes.map(toEasternIso);

describe('showLinks', () => {
	it('lists each production once with its listing image and ignores other cards', () => {
		const links = showLinks(readFixture('listing'));
		assert.equal(links.length, 8);
		assert.deepEqual(links[0], {
			sourceUrl: 'https://civictheatre.com/theatre/upcoming-performances/a-christmas-carol.html',
			imageUrl: 'https://cdn.firespring.com/images/290e572a-c8c4-443c-97d6-3ee5dab59327.png',
		});
	});
});

describe('parseShowPage', () => {
	it('keeps upcoming days only, at the earliest showtime of each', () => {
		assert.deepEqual(startsOf('christmas-carol'), [
			'2026-12-17T19:30:00-05:00',
			'2026-12-18T19:30:00-05:00',
			'2026-12-19T15:00:00-05:00',
		]);
	});

	it('reads numeric dates such as "Saturday 12/19 - 10AM"', () => {
		assert.deepEqual(startsOf('hershel'), ['2026-12-19T10:00:00-05:00', '2026-12-20T10:00:00-05:00']);
	});

	it('takes the year from the weekday, before and after New Year', () => {
		assert.equal(startsOf('diary-of-anne-frank')[0], '2027-05-07T19:30:00-04:00');
		assert.deepEqual(startsOf('christmas-carol', new Date('2027-01-05T12:00:00Z')), []);
	});

	it('reads the title, the stage, and the description after the credits', () => {
		const show = parseShowPage(readFixture('diary-of-anne-frank'), NOW, noReport);
		assert.equal(show.title, 'The Diary of Anne Frank');
		assert.deepEqual(show.venue, { name: 'Civic’s Theatre514', city: 'Allentown', state: 'PA' });
		assert.match(show.description ?? '', /^The Diary of Anne Frank comes to Civic Theatre514/);
	});

	it('reports a showtime it cannot read', () => {
		const reports: string[] = [];
		const html = readFixture('hershel').replace('Saturday 12/19 - 10AM', 'Saturday the 19th at ten');
		const show = parseShowPage(html, NOW, (message) => reports.push(message));

		assert.equal(show.startTimes.length, 1);
		assert.deepEqual(reports, ['unreadable showtime for Hershel and the Hanukkah Goblins: "Saturday the 19th at ten"']);
	});

	it('throws when the page has no showtimes', () => {
		assert.throws(() => parseShowPage(readFixture('new-play-readings'), NOW, noReport), /no showtimes/);
	});
});

describe('civic adapter', () => {
	const showUrl = (slug: string): string => `https://civictheatre.com/theatre/upcoming-performances/${slug}.html`;
	const pages = new Map([
		['https://civictheatre.com/theatre/', readFixture('listing')],
		[showUrl('hershel-and-the-hanukkah-goblins'), readFixture('hershel')],
		[showUrl('january-new-play-reading-series'), readFixture('new-play-readings')],
	]);
	const getHtml = async (url: string): Promise<string> => {
		const html = pages.get(url);
		if (!html) throw new Error(`HTTP 404 for ${url}`);
		return html;
	};

	it('lists one item per day, skips pages it cannot read, and serves details without more requests', async () => {
		const reports: string[] = [];
		const adapter = createCivicAdapter(() => NOW);
		const items = await adapter.fetchListing(getHtml, (message) => reports.push(message));

		assert.equal(items.length, 2);
		assert.equal(items[0].rawTitle, 'Hershel and the Hanukkah Goblins');
		assert.ok(reports.some((message) => message.includes('reading-series') && message.includes('no showtimes')));
		assert.ok(reports.some((message) => message.includes('the-prom') && message.includes('404')));

		const detail = await adapter.fetchDetail(items[0].sourceUrl, async () => {
			throw new Error('fetchDetail must not make requests');
		});
		assert.equal(detail.venue?.name, 'Civic’s Theatre514');
		assert.equal(detail.imageUrl, 'https://cdn.firespring.com/images/a92f7992-016d-4442-8fe5-8311e7f3c938.png');
	});
});
