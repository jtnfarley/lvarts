import { loadUpcomingEvents } from "@/lib/dashboard/widgets/upcomingEvents/load";
import UpcomingEventsView from "@/components/Dashboard/widgets/UpcomingEventsView";

export default async function UpcomingEvents() {
	return <UpcomingEventsView data={await loadUpcomingEvents()} />;
}
