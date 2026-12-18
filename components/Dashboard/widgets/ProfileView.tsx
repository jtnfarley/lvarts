import Profile from "@/components/Cards/Profile";
import type { WidgetConfigs, WidgetData } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";

export default function ProfileView({ data: profile, config, viewer }: { data: WidgetData['profile']; config: WidgetConfigs['profile']; viewer: User }) {
	if (!profile) return null;

	return (
		<Profile
			profile={profile}
			user={viewer}
			theme="lvartsmusic"
			showBio={config.showBio}
			showPostCount={config.showPostCount}
			showLinks={config.showLinks}
		/>
	);
}
