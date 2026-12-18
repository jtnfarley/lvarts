import { getUpcomingEvents } from '@/app/data/posts';
import type { WidgetData } from '@/lib/models/dashboard';

// Only the fields the widget shows, so the whole feed row isn't sent to the browser.
export const loadUpcomingEvents = async (): Promise<WidgetData['upcomingEvents']> => {
	const events = await getUpcomingEvents(5);
	return events.map(({ id, eventname, eventdate, venuename }) => ({ id, eventname, eventdate, venuename }));
};
