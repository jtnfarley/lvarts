import { prisma } from '@/prisma';
import { claimAiUse, type UsageRules } from '@/lib/aiUsage';
import { buildIcs, includeStatuses } from '@/lib/calendar/ics';
import { hashFeedToken, tokenFromPath } from '@/lib/calendar/feedToken';
import { loadUpcomingRsvps } from '@/lib/events/rsvpStore';
import { feedInclude } from '@/lib/dashboard/widgets/myCalendar/load';

// A member's Going and Interested events as a calendar feed. No session: calendar apps fetch
// it on their own, so the unguessable token in the path is the only key.

// Calendar apps refresh every few minutes to a few hours; this only stops a runaway client.
const FEED_LIMITS: UsageRules = { perUserLimit: 300, siteLimit: 200000, windowHours: 24 };

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

const notFound = () => new Response('Not found', { status: 404 });

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
	const token = tokenFromPath((await params).token);
	if (!token) return notFound();

	const feed = await prisma.calendarfeeds.findUnique({ where: { tokenhash: hashFeedToken(token) }, select: { userdetailsid: true } });
	if (!feed) return notFound();

	const claim = await claimAiUse('calendar-feed', feed.userdetailsid, FEED_LIMITS);
	if (!claim.ok) return new Response('Too many requests', { status: 429, headers: { 'Retry-After': '3600' } });

	const [rsvps, include] = await Promise.all([loadUpcomingRsvps(feed.userdetailsid), feedInclude(feed.userdetailsid)]);
	const body = buildIcs(includeStatuses(rsvps, include), { siteUrl: siteUrl(), now: new Date() });

	return new Response(body, {
		headers: {
			'Content-Type': 'text/calendar; charset=utf-8',
			'Content-Disposition': 'inline; filename="lvartandmusic.ics"',
			'Cache-Control': 'private, no-store',
		},
	});
}
