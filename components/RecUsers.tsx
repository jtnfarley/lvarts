import {currentUser} from "@/app/data/currentUser";
import { loadWhoToFollow } from "@/lib/dashboard/widgets/whoToFollow/load";
import RecUsersShuffler from "./Cards/RecUsersShuffler";

export default async function RecUsers() {
	const user = await currentUser();

	const randUsers = await loadWhoToFollow(user);

	return (
		<section>
			<RecUsersShuffler randUsers={randUsers} user={user}/>
		</section>
	)
}
