import { currentUser } from "@/app/data/currentUser";
import { WIDGETS } from "@/lib/dashboard/widgets";
import { loadUpcomingEvents } from "@/lib/dashboard/widgets/upcomingEvents/load";
import UpcomingEventsView from "@/components/Dashboard/widgets/UpcomingEventsView";

// Upcoming Events with the default settings, for the fixed sidebar on pages other than /home.
export default async function UpcomingEvents() {
	const user = await currentUser();
	const config = WIDGETS.upcomingEvents.defaultConfig;
	const data = user.userdetails ? await loadUpcomingEvents(user.userdetails.id, config) : { events: [], month: null };

	return <UpcomingEventsView data={data} config={config} />;
}
