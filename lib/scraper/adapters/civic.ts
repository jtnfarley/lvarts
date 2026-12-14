import * as cheerio from 'cheerio';
import { easternDate, easternWallTimeToDate } from '../eastern';
import type { EventDetail, ListingItem, ScrapedVenue, SourceAdapter } from '../types';
import { trimDescription } from './godfrey';

const LISTING_URL = 'https://civictheatre.com/theatre/';
const SHOW_PATH = '/theatre/upcoming-performances/';
const MIN_DESCRIPTION_LENGTH = 80;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// A line that opens with a weekday is a performance; legends and notes below the list don't.
const WEEKDAY_LINE = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i;
// "Fri, Dec 4, @ 7:30pm (H)" or "Saturday 12/12 - 10AM". Groups: weekday, month name, day, month number, day, hour, minute, am/pm.
const SHOWTIME =
	/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*,?\s+(?:([a-z]{3})[a-z]*\.?\s+(\d{1,2})|(\d{1,2})\/(\d{1,2})),?\s*[@–-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i;

export type ShowLink = { sourceUrl: string; imageUrl: string | null };

export const showLinks = (listingHtml: string): ShowLink[] => {
	const $ = cheerio.load(listingHtml);
	const shows = new Map<string, ShowLink>();
	$('li.collection-item').each((_, item) => {
		const href = $(item).find(`a[href*="${SHOW_PATH}"]`).attr('href');
		if (!href) return;
		const url = new URL(href, LISTING_URL);
		if (url.hostname !== 'civictheatre.com') return;
		shows.set(url.href, { sourceUrl: url.href, imageUrl: $(item).find('img').attr('src') ?? null });
	});
	return [...shows.values()];
};

// The page gives no year, so take the one where the date falls on the stated weekday.
const showtimeFrom = (line: string, now: Date): Date | null => {
	const match = SHOWTIME.exec(line);
	if (!match) return null;

	const [, weekday, monthName, namedDay, monthDigits, numericDay, hourText, minuteText, meridiem] = match;
	const month = monthName ? MONTHS.indexOf(monthName.toLowerCase()) + 1 : Number(monthDigits);
	const day = Number(namedDay ?? numericDay);
	if (month < 1 || month > 12) return null;

	const wanted = WEEKDAYS.indexOf(weekday.toLowerCase());
	const thisYear = now.getUTCFullYear();
	const year = [thisYear, thisYear + 1, thisYear - 1].find(
		(candidate) => new Date(Date.UTC(candidate, month - 1, day)).getUTCDay() === wanted,
	);
	if (!year) return null;

	const hour = (Number(hourText) % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0);
	return easternWallTimeToDate(year, month, day, hour, Number(minuteText ?? 0));
};

const textLines = (text: string): string[] =>
	text
		.split(/\r?\n/)
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.filter(Boolean);

export type CivicShow = {
	title: string;
	// Upcoming performances only, one per day.
	startTimes: Date[];
	description: string | null;
	venue: ScrapedVenue | null;
};

// Throws when the page has no showtimes, so the caller can skip that show and say why.
export const parseShowPage = (html: string, now: Date, report: (message: string) => void): CivicShow => {
	const $ = cheerio.load(html);
	$('br').replaceWith('\n');

	const title = $('h1.page-title').text().replace(/\s+/g, ' ').trim();
	if (!title) throw new Error('no title');

	const showtimeBlock = $('.collection-item-label')
		.filter((_, label) => $(label).text().trim() === 'Showtimes')
		.next('.collection-item-description');
	const performanceLines = showtimeBlock
		.find('p')
		.toArray()
		.flatMap((paragraph) => textLines($(paragraph).text()))
		.filter((line) => WEEKDAY_LINE.test(line));
	if (performanceLines.length === 0) throw new Error('no showtimes on the page');

	// One showtime per day, the earliest: the importer makes one event per day.
	const earliestByDay = new Map<string, Date>();
	for (const line of performanceLines) {
		const startsAt = showtimeFrom(line, now);
		if (!startsAt) {
			report(`unreadable showtime for ${title}: "${line}"`);
			continue;
		}
		if (startsAt.getTime() < now.getTime()) continue;
		const day = easternDate(startsAt);
		const known = earliestByDay.get(day);
		if (!known || startsAt < known) earliestByDay.set(day, startsAt);
	}

	const overview = $('h3')
		.filter((_, heading) => $(heading).text().trim() === 'Overview')
		.first()
		.nextAll()
		.toArray()
		.flatMap((element) => textLines($(element).text()));
	// Credits come first, then "Venue: <stage>", then the description.
	const venueIndex = overview.findIndex((line) => /^venue:/i.test(line));
	const venueName = overview[venueIndex]?.replace(/^venue:\s*/i, '');
	const description = overview.slice(venueIndex + 1).find((line) => line.length >= MIN_DESCRIPTION_LENGTH);

	return {
		title,
		startTimes: [...earliestByDay.values()].sort((a, b) => a.getTime() - b.getTime()),
		description: description ? trimDescription(description) : null,
		venue: venueIndex >= 0 && venueName ? { name: venueName, city: 'Allentown', state: 'PA' } : null,
	};
};

export const createCivicAdapter = (now: () => Date = () => new Date()): SourceAdapter => {
	// The showtimes only exist on the show pages, so the listing reads them all and fetchDetail answers from here.
	const detailsByUrl = new Map<string, EventDetail>();

	return {
		detailsInListing: true,

		fetchListing: async (getHtml, report) => {
			detailsByUrl.clear();
			const items: ListingItem[] = [];

			for (const { sourceUrl, imageUrl } of showLinks(await getHtml(LISTING_URL))) {
				try {
					const show = parseShowPage(await getHtml(sourceUrl), now(), report);
					// The image comes from the listing: a show page's og:image is often a generic site picture.
					detailsByUrl.set(sourceUrl, { startsAt: null, imageUrl, description: show.description, venue: show.venue });
					for (const startsAt of show.startTimes) items.push({ sourceUrl, rawTitle: show.title, startsAt });
				} catch (error) {
					report(`skipped ${sourceUrl}: ${error instanceof Error ? error.message : String(error)}`);
				}
			}
			return items;
		},

		fetchDetail: async (url) => {
			const detail = detailsByUrl.get(url);
			if (!detail) throw new Error(`civic: no listing data for ${url}`);
			return detail;
		},
	};
};

export const civicAdapter = createCivicAdapter();
