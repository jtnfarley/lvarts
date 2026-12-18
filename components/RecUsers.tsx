import {currentUser} from "@/app/data/currentUser";
import { WIDGETS } from "@/lib/dashboard/widgets";
import { loadWhoToFollow } from "@/lib/dashboard/widgets/whoToFollow/load";
import WhoToFollowList from "@/components/Dashboard/widgets/WhoToFollowList";

// Who to follow with the default settings, for the fixed sidebar and the small-screen card on /home.
export default async function RecUsers() {
	const user = await currentUser();
	const config = WIDGETS.whoToFollow.defaultConfig;
	const data = user.userdetails ? await loadWhoToFollow(user.userdetails.id, config) : { people: [], pages: [] };

	return (
		<section>
			<WhoToFollowList data={data} config={config} viewer={user}/>
		</section>
	);
}
