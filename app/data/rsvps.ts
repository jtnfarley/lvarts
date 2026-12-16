'use server'

import { isLoggedIn } from './currentUser';
import { isRsvpStatus, visibleRsvps, type RsvpPerson } from '@/lib/events/rsvp';
import { isPublicEvent, loadRsvpCandidates, loadUpcomingRsvps, type UpcomingRsvp } from '@/lib/events/rsvpStore';

export type RsvpList = { people: RsvpPerson[]; hidden: number };

// Who is going to (or interested in) an event, as far as the viewer may see. The viewer
// comes from the session, so a signed-out visitor sees only members who chose "Everyone".
export const getRsvpList = async (eventId: unknown, status: unknown): Promise<RsvpList> => {
	if (!Number.isInteger(eventId) || typeof eventId !== 'number' || !isRsvpStatus(status)) return { people: [], hidden: 0 };
	if (!(await isPublicEvent(eventId))) return { people: [], hidden: 0 };

	const viewerId = (await isLoggedIn())?.userdetails?.id;
	return visibleRsvps(await loadRsvpCandidates(eventId, status, viewerId), viewerId);
};

// The session user's own upcoming plans, soonest first.
export const getMyUpcomingRsvps = async (): Promise<UpcomingRsvp[]> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	return userdetailsid ? loadUpcomingRsvps(userdetailsid) : [];
};
