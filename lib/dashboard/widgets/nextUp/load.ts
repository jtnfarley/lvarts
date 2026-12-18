import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import type { NextUpData, NextUpEvent } from '@/lib/models/dashboard';
import { publicEventPostJoin } from '../eventSql';

// The viewer's soonest upcoming event marked Going (Interested doesn't count). The address is
// the venue's own, or its city and state when it has none.
export const nextUpQuery = (viewerId: number, now: Date): Prisma.Sql => Prisma.sql`
	SELECT
		p.id, ev.eventname, ev.eventdate, v.venuename,
		ev.pricetype, ev.pricemin, ev.pricemax, ev.soldout, ev.agepolicy, ev.ticketurl,
		COALESCE(NULLIF(v.address, ''), NULLIF(concat_ws(', ', c.city, s.stateabbr), '')) AS address
	FROM eventrsvps r
	JOIN events ev ON ev.id = r.eventid
	${publicEventPostJoin(viewerId)}
	LEFT JOIN venues v ON v.id = ev.venueid
	LEFT JOIN cities c ON c.id = v.cityid
	LEFT JOIN states s ON s.id = v.stateid
	WHERE r.userdetailsid = ${viewerId}
		AND r.status = 'going'
		AND ev.eventdate > ${now}
	ORDER BY ev.eventdate, ev.id
	LIMIT 1
`;

type NextUpRow = Omit<NextUpEvent, 'rsvp'>;

export const loadNextUp = async (viewerId: number, now = new Date()): Promise<NextUpData> => {
	const [row] = await prisma.$queryRaw<NextUpRow[]>(nextUpQuery(viewerId, now));
	return { event: row ? { ...row, rsvp: 'going' } : null, serverNow: now };
};
