import RecUsersShuffler from "@/components/Cards/RecUsersShuffler";
import type { WidgetData } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";

export default function WhoToFollowView({ data: users, viewer }: { data: WidgetData['whoToFollow']; viewer: User }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				Who to follow
			</h2>
			<section>
				<RecUsersShuffler randUsers={users} user={viewer}/>
			</section>
		</section>
	);
}
