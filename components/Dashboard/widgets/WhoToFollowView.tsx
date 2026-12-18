import type { WidgetConfigs, WidgetData } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import WhoToFollowList from "./WhoToFollowList";

export default function WhoToFollowView({ data, config, viewer }: { data: WidgetData['whoToFollow']; config: WidgetConfigs['whoToFollow']; viewer: User }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				Who to follow
			</h2>
			<section>
				<WhoToFollowList data={data} config={config} viewer={viewer}/>
			</section>
		</section>
	);
}
