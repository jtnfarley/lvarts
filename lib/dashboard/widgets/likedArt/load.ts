import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import imageUrl from '@/constants/imageUrl';
import { notBlockedByViewer } from '@/lib/blocks';
import type { LikedArtConfig, LikedArtItem } from '@/lib/models/dashboard';

// Image posts the viewer liked, newest like first (postlikes has no time, so the newest row id).
// Skips private and rejected posts and posts by members the viewer blocked. A medium is matched
// through the page the post was made as, so it only finds posts made as visual artist pages.
export const likedArtQuery = (viewerId: number, config: LikedArtConfig): Prisma.Sql => Prisma.sql`
	SELECT p.id AS "postId", p.postfile, author.userdir, author.displayname, author.handle,
		pg.name AS pagename, pg.handle AS pagehandle
	FROM (
		SELECT postid, MAX(id) AS likeid FROM postlikes WHERE userdetailsid = ${viewerId} GROUP BY postid
	) liked
	JOIN posts p ON p.id = liked.postid
	JOIN posttypes pt ON pt.id = p.posttypeid
	JOIN filetypes ft ON ft.id = p.postfiletypeid
	JOIN LATERAL (
		SELECT ud.id, ud.userdir, ud.displayname, ud.handle
		FROM usertoposts utp
		JOIN userdetails ud ON ud.id = utp.userdetailsid
		WHERE utp.postid = p.id
		ORDER BY utp.id
		LIMIT 1
	) author ON ${notBlockedByViewer(viewerId, Prisma.sql`author.id`)}
	LEFT JOIN pages pg ON pg.id = p.pageid
	WHERE p.postfile IS NOT NULL
		AND ft.filetype LIKE 'image/%'
		AND p.privatepost IS NOT TRUE
		AND pt.posttype NOT IN ('zine_rejected', 'event_import_rejected')
		${config.medium === 'all' ? Prisma.empty : Prisma.sql`AND ${config.medium} = ANY(pg.mediums)`}
	ORDER BY liked.likeid DESC
	LIMIT ${config.count}
`;

type ArtRow = {
	postId: number;
	postfile: string;
	userdir: string | null;
	displayname: string | null;
	handle: string | null;
	pagename: string | null;
	pagehandle: string | null;
};

export const toLikedArtItem = (row: ArtRow): LikedArtItem[] => {
	if (!row.userdir) return [];
	const credit = row.pagename && row.pagehandle
		? { kind: 'page' as const, name: row.pagename, handle: row.pagehandle }
		: { kind: 'member' as const, name: row.displayname || `@${row.handle ?? ''}`, handle: row.handle ?? '' };
	return [{ postId: row.postId, imageUrl: `${imageUrl}/${row.userdir}/${row.postfile}`, credit }];
};

export const loadLikedArt = async (viewerId: number, config: LikedArtConfig): Promise<LikedArtItem[]> => {
	const rows = await prisma.$queryRaw<ArtRow[]>(likedArtQuery(viewerId, config));
	return rows.flatMap(toLikedArtItem);
};
