import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { notBlockedByViewer } from '@/lib/blocks';
import { eventFilterSql } from '@/lib/events/eventFilters';
import { isRsvpStatus } from '@/lib/events/rsvp';
import type { UpcomingEventItem, UpcomingEventsConfig, UpcomingEventsData } from '@/lib/models/dashboard';
import { easternMonth, monthRange } from './month';

// A month of events is far more than a list; this only stops a runaway query.
export const MONTH_EVENT_LIMIT = 200;

// Which events the source picks, for the viewer. followedPages: a followed page plays the
// event (lineup) or is the event's venue page.
export const sourceSql = (source: UpcomingEventsConfig['source'], viewerId: number): Prisma.Sql => {
	if (source === 'mine') return Prisma.sql`AND r.status IS NOT NULL`;
	if (source === 'followedPages') {
		return Prisma.sql`AND (
			EXISTS (
				SELECT 1 FROM eventlineup el
				JOIN pagefollows pf ON pf.pageid = el.pageid AND pf.userdetailsid = ${viewerId}
				WHERE el.eventid = ev.id
			)
			OR EXISTS (
				SELECT 1 FROM pages vp
				JOIN pagefollows pf ON pf.pageid = vp.id AND pf.userdetailsid = ${viewerId}
				WHERE vp.venueid = ev.venueid
			)
		)`;
	}
	return Prisma.empty;
};

// Any of the chosen genres.
const genresSql = (genres: string[]): Prisma.Sql =>
	genres.length ? Prisma.sql`AND ev.genres && ${genres}::text[]` : Prisma.empty;

export type EventsWindow = { startsAt: Date; endsAt: Date | null; limit: number };

// List: the next config.count events from now. Month: every event in the Eastern month.
export const eventsWindow = (config: UpcomingEventsConfig, now: Date): { window: EventsWindow; month: UpcomingEventsData['month'] } => {
	if (config.view === 'month') {
		const month = easternMonth(now);
		return { window: { ...monthRange(month), limit: MONTH_EVENT_LIMIT }, month };
	}
	return { window: { startsAt: now, endsAt: null, limit: config.count }, month: null };
};

// One row per event: its first published event post (rejected imports and zines have another
// post type, private posts are pending). Events posted by members the viewer blocked are hidden.
export const upcomingEventsQuery = (viewerId: number, config: UpcomingEventsConfig, window: EventsWindow): Prisma.Sql => Prisma.sql`
	SELECT DISTINCT ON (ev.eventdate, ev.id)
		p.id, ev.eventname, ev.eventdate, v.venuename,
		ev.pricetype, ev.pricemin, ev.pricemax, ev.soldout, ev.agepolicy,
		r.status AS rsvp
	FROM events ev
	JOIN posts p ON p.eventid = ev.id
	JOIN posttypes pt ON pt.id = p.posttypeid
	LEFT JOIN venues v ON v.id = ev.venueid
	LEFT JOIN eventrsvps r ON r.eventid = ev.id AND r.userdetailsid = ${viewerId}
	WHERE pt.posttype = 'event'
		AND p.privatepost IS NOT TRUE
		AND ${notBlockedByViewer(viewerId, Prisma.sql`(SELECT utp.userdetailsid FROM usertoposts utp WHERE utp.postid = p.id ORDER BY utp.id LIMIT 1)`)}
		AND ev.eventdate >= ${window.startsAt}
		${window.endsAt ? Prisma.sql`AND ev.eventdate < ${window.endsAt}` : Prisma.empty}
		${eventFilterSql({ free: config.free, under20: config.under20, allAges: config.allAges })}
		${genresSql(config.genres)}
		${sourceSql(config.source, viewerId)}
	ORDER BY ev.eventdate, ev.id, p.id
	LIMIT ${window.limit}
`;

type EventRow = Omit<UpcomingEventItem, 'rsvp'> & { rsvp: string | null };

export const loadUpcomingEvents = async (viewerId: number, config: UpcomingEventsConfig, now = new Date()): Promise<UpcomingEventsData> => {
	const { window, month } = eventsWindow(config, now);
	const rows = await prisma.$queryRaw<EventRow[]>(upcomingEventsQuery(viewerId, config, window));
	const events = rows.map((row) => ({ ...row, rsvp: isRsvpStatus(row.rsvp) ? row.rsvp : null }));
	return { events, month };
};
