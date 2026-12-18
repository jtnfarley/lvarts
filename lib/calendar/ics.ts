import { easternParts, isDateOnly } from '@/lib/cards/text';
import type { RsvpStatus } from '@/lib/events/rsvp';

// Builds the private calendar feed (RFC 5545). Pure, so the output is tested without a database.

export type FeedEvent = {
	eventId: number;
	postId: number;
	eventName: string | null;
	eventDate: Date;
	venueName: string | null;
	status: RsvpStatus;
};

// Events have no end time, so timed events are given two hours.
const ASSUMED_LENGTH_MS = 2 * 60 * 60 * 1000;

export const includeStatuses = <T extends { status: RsvpStatus }>(events: T[], include: 'going' | 'both'): T[] =>
	include === 'going' ? events.filter((event) => event.status === 'going') : events;

const escapeText = (value: string): string =>
	value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

const utcStamp = (date: Date): string => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const pad = (value: number) => String(value).padStart(2, '0');

const easternDateStamp = (date: Date, addDays = 0): string => {
	const { year, month, day } = easternParts(date);
	const shifted = new Date(Date.UTC(year, month - 1, day + addDays));
	return `${shifted.getUTCFullYear()}${pad(shifted.getUTCMonth() + 1)}${pad(shifted.getUTCDate())}`;
};

// Lines longer than 75 bytes continue on the next line after a space; a character is never split.
export const foldLine = (line: string): string => {
	const encoder = new TextEncoder();
	const pieces: string[] = [];
	let current = '';
	for (const character of line) {
		const limit = pieces.length === 0 ? 75 : 74; // continuation lines start with a space
		if (encoder.encode(current + character).length > limit) {
			pieces.push(current);
			current = '';
		}
		current += character;
	}
	pieces.push(current);
	return pieces.join('\r\n ');
};

const eventLines = (event: FeedEvent, siteUrl: string, now: Date): string[] => {
	const name = event.eventName || 'Event';
	const summary = event.status === 'interested' ? `${name} (interested)` : name;
	const dates = isDateOnly(event.eventDate)
		? [`DTSTART;VALUE=DATE:${easternDateStamp(event.eventDate)}`, `DTEND;VALUE=DATE:${easternDateStamp(event.eventDate, 1)}`]
		: [`DTSTART:${utcStamp(event.eventDate)}`, `DTEND:${utcStamp(new Date(event.eventDate.getTime() + ASSUMED_LENGTH_MS))}`];

	return [
		'BEGIN:VEVENT',
		`UID:event-${event.eventId}@lvartandmusic.com`,
		`DTSTAMP:${utcStamp(now)}`,
		...dates,
		`SUMMARY:${escapeText(summary)}`,
		...(event.venueName ? [`LOCATION:${escapeText(event.venueName)}`] : []),
		`URL:${siteUrl}/post/${event.postId}`,
		`DESCRIPTION:${escapeText(`Details: ${siteUrl}/post/${event.postId}`)}`,
		'END:VEVENT',
	];
};

export const buildIcs = (events: FeedEvent[], { siteUrl, now }: { siteUrl: string; now: Date }): string => {
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//LV Art & Music//My calendar//EN',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'X-WR-CALNAME:LV Art & Music plans',
		...events.flatMap((event) => eventLines(event, siteUrl, now)),
		'END:VCALENDAR',
	];
	return `${lines.map(foldLine).join('\r\n')}\r\n`;
};
