'use server'

import { isLoggedIn } from '@/app/data/currentUser';
import { prisma } from '@/prisma';
import { claimAiUse, type UsageRules } from '@/lib/aiUsage';
import { feedUrl, hashFeedToken, newFeedToken } from '@/lib/calendar/feedToken';

export type CalendarLinkResult = { ok: true; url: string } | { ok: false; error: string };

const LINK_LIMITS: UsageRules = { perUserLimit: 20, siteLimit: 5000, windowHours: 24 };

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

// Makes the session member's private calendar link, replacing any earlier one (which stops
// working). The link is returned only here; the database keeps just its hash.
export const createCalendarLink = async (): Promise<CalendarLinkResult> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };

	const claim = await claimAiUse('calendar-link', userdetailsid, LINK_LIMITS);
	if (!claim.ok) return { ok: false, error: 'You have made a lot of links today. Please try again tomorrow.' };

	const token = newFeedToken();
	const tokenhash = hashFeedToken(token);
	await prisma.calendarfeeds.upsert({
		where: { userdetailsid },
		create: { userdetailsid, tokenhash },
		update: { tokenhash, createdat: new Date() },
	});
	return { ok: true, url: feedUrl(siteUrl(), token) };
};
