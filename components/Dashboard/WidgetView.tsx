import type { LoadedWidget } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import ProfileView from "./widgets/ProfileView";
import WeatherView from "./widgets/WeatherView";
import UpcomingEventsView from "./widgets/UpcomingEventsView";
import WhoToFollowView from "./widgets/WhoToFollowView";
import YourPagesView from "./widgets/YourPagesView";
import MyCalendarView from "./widgets/MyCalendarView";
import LikedArtView from "./widgets/LikedArtView";
import HeadsUpView from "./widgets/HeadsUpView";
import RadioToLiveView from "./widgets/RadioToLiveView";
import NextUpView from "./widgets/NextUpView";
import PlanUsageView from "./widgets/PlanUsageView";

// Renders a widget from its loaded data only, so it works on the server and in the editor.
export default function WidgetView({ widget, viewer }: { widget: LoadedWidget; viewer: User }) {
	switch (widget.key) {
		case 'profile':
			return <ProfileView data={widget.data} config={widget.config} viewer={viewer}/>;
		case 'weather':
			return <WeatherView data={widget.data}/>;
		case 'upcomingEvents':
			return <UpcomingEventsView data={widget.data} config={widget.config}/>;
		case 'whoToFollow':
			return <WhoToFollowView data={widget.data} config={widget.config} viewer={viewer}/>;
		case 'yourPages':
			return <YourPagesView data={widget.data}/>;
		case 'myCalendar':
			return <MyCalendarView data={widget.data}/>;
		case 'likedArt':
			return <LikedArtView data={widget.data}/>;
		case 'headsUp':
			return <HeadsUpView data={widget.data}/>;
		case 'radioToLive':
			return <RadioToLiveView data={widget.data}/>;
		case 'nextUp':
			return <NextUpView data={widget.data}/>;
		case 'planUsage':
			return <PlanUsageView data={widget.data}/>;
	}
}

export function WidgetError() {
	return (
		<section className="lvartsmusic-card px-4 py-3 text-sm text-lvartsmusic-muted">
			This widget couldn&apos;t load.
		</section>
	);
}
