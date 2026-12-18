import type { LoadedWidget } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import ProfileView from "./widgets/ProfileView";
import WeatherView from "./widgets/WeatherView";
import UpcomingEventsView from "./widgets/UpcomingEventsView";
import WhoToFollowView from "./widgets/WhoToFollowView";

// Renders a widget from its loaded data only, so it works on the server and in the editor.
export default function WidgetView({ widget, viewer }: { widget: LoadedWidget; viewer: User }) {
	switch (widget.key) {
		case 'profile':
			return <ProfileView data={widget.data} viewer={viewer}/>;
		case 'weather':
			return <WeatherView data={widget.data}/>;
		case 'upcomingEvents':
			return <UpcomingEventsView data={widget.data}/>;
		case 'whoToFollow':
			return <WhoToFollowView data={widget.data} viewer={viewer}/>;
	}
}

export function WidgetError() {
	return (
		<section className="lvartsmusic-card px-4 py-3 text-sm text-lvartsmusic-muted">
			This widget couldn&apos;t load.
		</section>
	);
}
