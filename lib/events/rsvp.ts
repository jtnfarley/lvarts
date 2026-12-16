import { Prisma } from '@prisma/client';
import { notBlockedByViewer } from '@/lib/blocks';

export const RSVP_STATUSES = ['going', 'interested'] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

export const RSVP_VISIBILITIES = {
	public: 'Everyone',
	followers: 'People who follow you',
	private: 'Only you',
} as const;
export type RsvpVisibility = keyof typeof RSVP_VISIBILITIES;

export const isRsvpStatus = (value: unknown): value is RsvpStatus =>
	RSVP_STATUSES.some((status) => status === value);

export const isRsvpVisibility = (value: unknown): value is RsvpVisibility =>
	typeof value === 'string' && Object.hasOwn(RSVP_VISIBILITIES, value);

export type RsvpPerson = { handle: string | null; displayname: string | null; avatar: string | null; userdir: string | null };

// Counts include everyone; `friends` only shows people the viewer may see.
export type RsvpSummary = { going: number; interested: number; mine: RsvpStatus | null; friends: RsvpPerson[] };

// Whether the viewer may see that this member marked an event. "followers" means people who
// follow the member. Unknown values are treated as private.
export const canSeeRsvp = (member: {
	visibility: string;
	isSelf: boolean;
	viewerFollows: boolean;
	viewerBlocked: boolean;
}): boolean => {
	if (member.isSelf) return true;
	if (member.viewerBlocked) return false;
	if (member.visibility === 'public') return true;
	return member.visibility === 'followers' && member.viewerFollows;
};

export type RsvpCandidate = RsvpPerson & {
	userdetailsid: number;
	rsvpvisibility: string;
	viewerfollows: boolean;
	viewerblocked: boolean;
};

// The people the viewer may see, plus how many others marked the event without being shown.
export const visibleRsvps = (candidates: RsvpCandidate[], viewerId: number | undefined): { people: RsvpPerson[]; hidden: number } => {
	const people: RsvpPerson[] = [];
	for (const candidate of candidates) {
		const visible = canSeeRsvp({
			visibility: candidate.rsvpvisibility,
			isSelf: candidate.userdetailsid === viewerId,
			viewerFollows: candidate.viewerfollows,
			viewerBlocked: candidate.viewerblocked,
		});
		if (visible) {
			people.push({ handle: candidate.handle, displayname: candidate.displayname, avatar: candidate.avatar, userdir: candidate.userdir });
		}
	}
	return { people, hidden: candidates.length - people.length };
};

export const RSVP_FRIEND_AVATARS = 3;

// The `rsvp` column of a feed row (`e` is the event, `pt` the post type). The friends are
// people the viewer follows, so canSeeRsvp reduces to: not private and not blocked.
export const rsvpSummarySelect = (viewerId: number | undefined): Prisma.Sql => {
	const mine = viewerId
		? Prisma.sql`(SELECT r.status FROM eventrsvps r WHERE r.eventid = e.id AND r.userdetailsid = ${viewerId})`
		: Prisma.sql`NULL`;
	const friends = viewerId
		? Prisma.sql`COALESCE((
			SELECT json_agg(friend) FROM (
				SELECT fud.handle, fud.displayname, fud.avatar, fud.userdir
				FROM eventrsvps r
				JOIN userdetails fud ON fud.id = r.userdetailsid
				WHERE r.eventid = e.id
				AND r.status = 'going'
				AND fud.rsvpvisibility IN ('public', 'followers')
				AND EXISTS (SELECT 1 FROM followers fo WHERE fo.userdetailsid = ${viewerId} AND fo.followinguserdetailsid = r.userdetailsid)
				AND ${notBlockedByViewer(viewerId, Prisma.sql`r.userdetailsid`)}
				ORDER BY r.updatedat DESC
				LIMIT ${RSVP_FRIEND_AVATARS}
			) friend
		), '[]'::json)`
		: Prisma.sql`'[]'::json`;

	return Prisma.sql`
		CASE WHEN pt.posttype = 'event' AND e.id IS NOT NULL THEN json_build_object(
			'going', (SELECT count(*)::int FROM eventrsvps r WHERE r.eventid = e.id AND r.status = 'going'),
			'interested', (SELECT count(*)::int FROM eventrsvps r WHERE r.eventid = e.id AND r.status = 'interested'),
			'mine', ${mine},
			'friends', ${friends}
		) END AS rsvp
	`;
};
