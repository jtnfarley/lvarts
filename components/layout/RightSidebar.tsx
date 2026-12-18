import RecUsers from '../RecUsers';
import SidebarSearch from "@/components/layout/SidebarSearch";
import UpcomingEvents from "@/components/UpcomingEvents";
import CurrentWeather from "@/components/CurrentWeather";

export default async function RightSidebar() {
	return (
		<aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-87.5 shrink-0 flex-col gap-4 overflow-y-auto pt-4 pb-[130px] pl-6 xl:flex">
			<SidebarSearch />

			<CurrentWeather />

			<UpcomingEvents />

			<RecUsers />
		</aside>
	)
}
