import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import type { RsvpCandidate, RsvpStatus } from './rsvp';

// Trusted: acts for whichever user is passed, with NO authorization. Only the guarded
// actions in app/actions/rsvp.ts and app/data/rsvps.ts call these, with the session user.

// Posts that make an event public: published, and not rejected (rejecting changes the post type).
const publicEventPost = { OR: [{ privatepost: false }, { privatepost: null }], posttypes: { posttype: 'event' } } satisfies Prisma.postsWhereInput;

export const isPublicEvent = async (eventId: number): Promise<boolean> =>
	(await prisma.events.count({ where: { id: eventId, posts: { some: publicEventPost } } })) > 0;

// Marking needs a public event that has not started yet.
export const canRsvpTo = async (eventId: number, now = new Date()): Promise<boolean> =>
	(await prisma.events.count({ where: { id: eventId, eventdate: { gt: now }, posts: { some: publicEventPost } } })) > 0;

export type RsvpCounts = { going: number; interested: number; mine: RsvpStatus | null };

export const rsvpCounts = async (eventId: number, userdetailsid: number): Promise<RsvpCounts> => {
	const [going, interested, mine] = await Promise.all([
		prisma.eventrsvps.count({ where: { eventid: eventId, status: 'going' } }),
		prisma.eventrsvps.count({ where: { eventid: eventId, status: 'interested' } }),
		prisma.eventrsvps.findUnique({ where: { eventid_userdetailsid: { eventid: eventId, userdetailsid } }, select: { status: true } }),
	]);
	return { going, interested, mine: mine?.status === 'going' || mine?.status === 'interested' ? mine.status : null };
};

// One row per user and event: a new status replaces the old one, null removes it.
export const saveRsvp = async (eventId: number, userdetailsid: number, status: RsvpStatus | null): Promise<void> => {
	const key = { eventid_userdetailsid: { eventid: eventId, userdetailsid } };
	if (status === null) {
		await prisma.eventrsvps.deleteMany({ where: { eventid: eventId, userdetailsid } });
		return;
	}
	await prisma.eventrsvps.upsert({
		where: key,
		create: { eventid: eventId, userdetailsid, status },
		update: { status, updatedat: new Date() },
	});
};

const RSVP_LIST_LIMIT = 500;

// Everyone with this status, most recent first, with what canSeeRsvp needs to decide.
export const loadRsvpCandidates = async (eventId: number, status: RsvpStatus, viewerId: number | undefined): Promise<RsvpCandidate[]> => {
	const viewer = viewerId ?? 0;
	return prisma.$queryRaw<RsvpCandidate[]>`
		SELECT
			ud.id AS userdetailsid, ud.handle, ud.displayname, ud.avatar, ud.userdir, ud.rsvpvisibility,
			EXISTS (SELECT 1 FROM followers fo WHERE fo.userdetailsid = ${viewer} AND fo.followinguserdetailsid = ud.id) AS viewerfollows,
			EXISTS (SELECT 1 FROM userblocks ub WHERE ub.blockeruserdetailsid = ${viewer} AND ub.blockeduserdetailsid = ud.id) AS viewerblocked
		FROM eventrsvps r
		JOIN userdetails ud ON ud.id = r.userdetailsid
		WHERE r.eventid = ${eventId} AND r.status = ${status}
		ORDER BY r.updatedat DESC
		LIMIT ${RSVP_LIST_LIMIT}
	`;
};

export type UpcomingRsvp = { postId: number; eventId: number; eventName: string | null; eventDate: Date; venueName: string | null; status: RsvpStatus };

export const loadUpcomingRsvps = async (userdetailsid: number, now = new Date()): Promise<UpcomingRsvp[]> => {
	const rows = await prisma.eventrsvps.findMany({
		where: { userdetailsid, events: { eventdate: { gte: now }, posts: { some: publicEventPost } } },
		include: { events: { include: { venues: true, posts: { where: publicEventPost, select: { id: true }, orderBy: { id: 'asc' }, take: 1 } } } },
		orderBy: { events: { eventdate: 'asc' } },
	});
	return rows.flatMap((row) => {
		const post = row.events.posts[0];
		const status = row.status;
		if (!post || !row.events.eventdate || (status !== 'going' && status !== 'interested')) return [];
		return [{ postId: post.id, eventId: row.eventid, eventName: row.events.eventname, eventDate: row.events.eventdate, venueName: row.events.venues?.venuename ?? null, status }];
	});
};

export const loadRsvpVisibility = async (userdetailsid: number): Promise<string> =>
	(await prisma.userdetails.findUnique({ where: { id: userdetailsid }, select: { rsvpvisibility: true } }))?.rsvpvisibility ?? 'followers';
