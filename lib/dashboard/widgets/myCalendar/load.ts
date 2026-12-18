import { prisma } from '@/prisma';
import { includeStatuses } from '@/lib/calendar/ics';
import { loadUpcomingRsvps } from '@/lib/events/rsvpStore';
import type { MyCalendarConfig, MyCalendarData } from '@/lib/models/dashboard';
import { WIDGETS } from '../../widgets';

export const loadMyCalendar = async (viewerId: number, config: MyCalendarConfig): Promise<MyCalendarData> => {
	const [rsvps, links] = await Promise.all([
		loadUpcomingRsvps(viewerId),
		prisma.calendarfeeds.count({ where: { userdetailsid: viewerId } }),
	]);
	const events = includeStatuses(rsvps, config.include)
		.slice(0, config.count)
		.map((rsvp) => ({ postId: rsvp.postId, eventName: rsvp.eventName, eventDate: rsvp.eventDate, venueName: rsvp.venueName, status: rsvp.status }));
	return { events, hasSyncLink: links > 0 };
};

// The calendar feed follows the member's My calendar setting; without the widget, both statuses.
export const feedInclude = async (userdetailsid: number): Promise<MyCalendarConfig['include']> => {
	const row = await prisma.dashboardwidgets.findUnique({
		where: { userdetailsid_widgetkey: { userdetailsid, widgetkey: 'myCalendar' } },
		select: { config: true },
	});
	return WIDGETS.myCalendar.parseConfig(row?.config).include;
};
