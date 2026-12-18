import Profile from "@/components/Cards/Profile";
import type { WidgetData } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";

export default function ProfileView({ data: profile, viewer }: { data: WidgetData['profile']; viewer: User }) {
	if (!profile) return null;

	return <Profile profile={profile} user={viewer} theme="lvartsmusic"/>;
}
