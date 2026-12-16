'use server'

import { revalidatePath } from 'next/cache';
import { isLoggedIn } from '@/app/data/currentUser';
import { prisma } from '@/prisma';
import { claimAiUse, type UsageRules } from '@/lib/aiUsage';
import { isRsvpStatus, isRsvpVisibility } from '@/lib/events/rsvp';
import { canRsvpTo, rsvpCounts, saveRsvp, type RsvpCounts } from '@/lib/events/rsvpStore';

export type RsvpResult = ({ ok: true } & RsvpCounts) | { ok: false; error: string };

// Not AI spending; the same counter caps how often one person can change their plans.
const RSVP_LIMITS: UsageRules = { perUserLimit: 300, siteLimit: 50000, windowHours: 24 };

// Hosts are not told when people mark an event. That would be a new push type: a column in
// notificationsettings and an entry in SETTING_BY_ACTIVITY (lib/push.ts).

// The member is always the logged-in user. status null clears their mark.
export const setRsvp = async (eventId: unknown, status: unknown): Promise<RsvpResult> => {
	if (!Number.isInteger(eventId) || typeof eventId !== 'number') return { ok: false, error: 'That event was not found.' };
	if (status !== null && !isRsvpStatus(status)) return { ok: false, error: 'That choice is not valid.' };

	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };

	if (!(await canRsvpTo(eventId))) return { ok: false, error: 'This event is over or not available.' };

	if (status !== null) {
		const claim = await claimAiUse('rsvp', userdetailsid, RSVP_LIMITS);
		if (!claim.ok) return { ok: false, error: 'You are changing plans too fast. Please try again later.' };
	}

	await saveRsvp(eventId, userdetailsid, status);
	return { ok: true, ...(await rsvpCounts(eventId, userdetailsid)) };
};

export const setRsvpVisibility = async (visibility: unknown): Promise<{ ok: true } | { ok: false; error: string }> => {
	if (!isRsvpVisibility(visibility)) return { ok: false, error: 'That setting is not valid.' };

	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };

	await prisma.userdetails.update({ where: { id: userdetailsid }, data: { rsvpvisibility: visibility } });
	revalidatePath('/settings');
	return { ok: true };
};
