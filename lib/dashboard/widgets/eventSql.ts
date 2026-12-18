import { Prisma } from '@prisma/client';
import { notBlockedByViewer } from '@/lib/blocks';

// Joins `p` to the event `ev`'s first published event post: not private (pending), not
// another post type (rejected imports change it), not posted by a member the viewer blocked.
// Events without such a post drop out of the query.
export const publicEventPostJoin = (viewerId: number): Prisma.Sql => Prisma.sql`
	JOIN LATERAL (
		SELECT ep.id
		FROM posts ep
		JOIN posttypes ept ON ept.id = ep.posttypeid
		WHERE ep.eventid = ev.id
			AND ept.posttype = 'event'
			AND ep.privatepost IS NOT TRUE
			AND ${notBlockedByViewer(viewerId, Prisma.sql`(SELECT utp.userdetailsid FROM usertoposts utp WHERE utp.postid = ep.id ORDER BY utp.id LIMIT 1)`)}
		ORDER BY ep.id
		LIMIT 1
	) p ON true
`;
