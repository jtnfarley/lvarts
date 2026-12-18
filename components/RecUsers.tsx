import {currentUser} from "@/app/data/currentUser";
import { WIDGETS } from "@/lib/dashboard/widgets";
import { loadWhoToFollow } from "@/lib/dashboard/widgets/whoToFollow/load";
import { hasSuggestions } from "@/lib/dashboard/widgets/whoToFollow/pick";
import WhoToFollowList from "@/components/Dashboard/widgets/WhoToFollowList";
import WhoToFollowView from "@/components/Dashboard/widgets/WhoToFollowView";

// The Who to follow card with the default settings: the fixed sidebar's, or with compact the
// small-screen card above the /home feed. Renders nothing when there is no one new to suggest.
export default async function RecUsers({ compact = false }: { compact?: boolean }) {
	const user = await currentUser();
	const config = WIDGETS.whoToFollow.defaultConfig;
	const data = user.userdetails ? await loadWhoToFollow(user.userdetails.id, config) : { people: [], pages: [] };

	if (!hasSuggestions(data)) return null;
	if (!compact) return <WhoToFollowView data={data} config={config} viewer={user}/>;

	return (
		<div className='lvartsmusic-card mb-4 p-4 xl:hidden'>
			<h2 className="mb-2 text-xl font-extrabold text-lvartsmusic-foreground">Who to follow</h2>
			<section>
				<WhoToFollowList data={data} config={config} viewer={user}/>
			</section>
		</div>
	);
}
