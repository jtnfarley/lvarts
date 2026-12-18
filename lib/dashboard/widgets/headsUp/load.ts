import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { isEventChangeField } from '@/lib/events/eventChanges';
import type { HeadsUpConfig, HeadsUpItem } from '@/lib/models/dashboard';
import { publicEventPostJoin } from '../eventSql';

export const HEADS_UP_DAYS = 14;
export const HEADS_UP_LIMIT = 20;

// The oldest change still shown: 14 days back, or the last "Dismiss all" if that is later.
export const headsUpSince = (config: HeadsUpConfig, now: Date): Date => {
	const twoWeeksAgo = new Date(now.getTime() - HEADS_UP_DAYS * 24 * 60 * 60 * 1000);
	const dismissed = config.dismissedBefore ? new Date(config.dismissedBefore) : null;
	return dismissed && dismissed > twoWeeksAgo ? dismissed : twoWeeksAgo;
};

// Changes to upcoming events the viewer marked, made after they marked them.
export const headsUpQuery = (viewerId: number, since: Date, now: Date): Prisma.Sql => Prisma.sql`
	SELECT c.id, c.field, c.oldvalue, c.newvalue, c.createdat, ev.eventname AS "eventName", p.id AS "postId"
	FROM eventchanges c
	JOIN eventrsvps r ON r.eventid = c.eventid AND r.userdetailsid = ${viewerId} AND c.createdat > r.createdat
	JOIN events ev ON ev.id = c.eventid
	${publicEventPostJoin(viewerId)}
	WHERE c.createdat > ${since}
		AND ev.eventdate >= ${now}
	ORDER BY c.createdat DESC
	LIMIT ${HEADS_UP_LIMIT}
`;

type ChangeRow = Omit<HeadsUpItem, 'field'> & { field: string };

export const loadHeadsUp = async (viewerId: number, config: HeadsUpConfig, now = new Date()): Promise<HeadsUpItem[]> => {
	const rows = await prisma.$queryRaw<ChangeRow[]>(headsUpQuery(viewerId, headsUpSince(config, now), now));
	return rows.flatMap((row) => (isEventChangeField(row.field) ? [{ ...row, field: row.field }] : []));
};
