import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import type { SuggestedPage, WhoToFollowConfig, WhoToFollowData } from '@/lib/models/dashboard';
import type UserDetails from '@/lib/models/userDetails';

// Each list is a random pool; the browser reshuffles it and shows config.count.
export const SUGGESTION_POOL = 20;

// Members the viewer doesn't follow yet, with a finished profile, not suspended, and with no
// block between them in either direction.
export const peopleQuery = (viewerId: number): Prisma.Sql => Prisma.sql`
	SELECT ud.id, ud.userid, ud.handle, ud.displayname, ud.avatar, ud.userdir, ud.biohtml, ud.createdat
	FROM userdetails ud
	WHERE ud.id <> ${viewerId}
		AND ud.handle IS NOT NULL AND ud.handle <> ''
		AND ud.suspended IS NOT TRUE
		AND NOT EXISTS (SELECT 1 FROM followers f WHERE f.userdetailsid = ${viewerId} AND f.followinguserdetailsid = ud.id)
		AND NOT EXISTS (
			SELECT 1 FROM userblocks ub
			WHERE (ub.blockeruserdetailsid = ${viewerId} AND ub.blockeduserdetailsid = ud.id)
				OR (ub.blockeruserdetailsid = ud.id AND ub.blockeduserdetailsid = ${viewerId})
		)
	ORDER BY random()
	LIMIT ${SUGGESTION_POOL}
`;

// Claimed pages (placeholders have no one behind them) the viewer doesn't follow or manage,
// and not owned by a member the viewer blocked.
export const pagesQuery = (viewerId: number): Prisma.Sql => Prisma.sql`
	SELECT pg.id, pg.handle, pg.name, pg.type, pg.avatar, pg.genres, pg.mediums
	FROM pages pg
	WHERE pg.claimed = true
		AND NOT EXISTS (SELECT 1 FROM pagefollows pf WHERE pf.pageid = pg.id AND pf.userdetailsid = ${viewerId})
		AND NOT EXISTS (SELECT 1 FROM pagemanagers pm WHERE pm.pageid = pg.id AND pm.userdetailsid = ${viewerId})
		AND NOT EXISTS (
			SELECT 1 FROM pagemanagers pm
			JOIN userblocks ub ON ub.blockeduserdetailsid = pm.userdetailsid AND ub.blockeruserdetailsid = ${viewerId}
			WHERE pm.pageid = pg.id AND pm.role = 'owner'
		)
	ORDER BY random()
	LIMIT ${SUGGESTION_POOL}
`;

export const loadWhoToFollow = async (viewerId: number, config: WhoToFollowConfig): Promise<WhoToFollowData> => {
	const [people, pages] = await Promise.all([
		config.suggest === 'pages' ? [] : prisma.$queryRaw<UserDetails[]>(peopleQuery(viewerId)),
		config.suggest === 'people' ? [] : prisma.$queryRaw<SuggestedPage[]>(pagesQuery(viewerId)),
	]);
	return { people, pages };
};
