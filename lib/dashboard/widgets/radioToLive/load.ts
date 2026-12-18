import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import type { RadioToLiveConfig, RadioToLiveItem } from '@/lib/models/dashboard';
import { publicEventPostJoin } from '../eventSql';

export const RADIO_TO_LIVE_LIMIT = 10;

// Pages whose audio posts the viewer hearted on the radio, playing an event in the next
// withinDays days (through the event lineup). Pages owned by a member the viewer blocked are skipped.
export const radioToLiveQuery = (viewerId: number, now: Date, until: Date): Prisma.Sql => Prisma.sql`
	WITH hearted AS (
		SELECT hp.pageid, COUNT(DISTINCT hp.id)::int AS tracks
		FROM postlikes pl
		JOIN posts hp ON hp.id = pl.postid
		JOIN posttypes hpt ON hpt.id = hp.posttypeid
		WHERE pl.userdetailsid = ${viewerId}
			AND pl.source = 'radio'
			AND hpt.posttype = 'audio'
			AND hp.pageid IS NOT NULL
		GROUP BY hp.pageid
	)
	SELECT DISTINCT ON (ev.eventdate, ev.id, pg.id)
		p.id AS "postId", pg.name AS "pageName", pg.handle AS "pageHandle",
		ev.eventdate AS "eventDate", v.venuename AS "venueName", h.tracks AS "heartedTracks"
	FROM hearted h
	JOIN pages pg ON pg.id = h.pageid
	JOIN eventlineup el ON el.pageid = pg.id
	JOIN events ev ON ev.id = el.eventid
	LEFT JOIN venues v ON v.id = ev.venueid
	${publicEventPostJoin(viewerId)}
	WHERE ev.eventdate >= ${now}
		AND ev.eventdate < ${until}
		AND NOT EXISTS (
			SELECT 1 FROM pagemanagers pm
			JOIN userblocks ub ON ub.blockeduserdetailsid = pm.userdetailsid AND ub.blockeruserdetailsid = ${viewerId}
			WHERE pm.pageid = pg.id AND pm.role = 'owner'
		)
	ORDER BY ev.eventdate, ev.id, pg.id
	LIMIT ${RADIO_TO_LIVE_LIMIT}
`;

export const loadRadioToLive = async (viewerId: number, config: RadioToLiveConfig, now = new Date()): Promise<RadioToLiveItem[]> => {
	const until = new Date(now.getTime() + config.withinDays * 24 * 60 * 60 * 1000);
	return prisma.$queryRaw<RadioToLiveItem[]>(radioToLiveQuery(viewerId, now, until));
};
