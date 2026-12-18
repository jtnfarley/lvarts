import { Geist } from "next/font/google";
import TopBar from "@/components/layout/TopBar";
import BottomBar from "@/components/layout/BottomBar";
import Initializer from "@/components/Initializer";
import { getUserFollowsDAL, getUserLikesDAL } from "@/app/data/user";
import type User from "@/lib/models/user";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

// The frame of every signed-in page: header, bottom bar and the row the columns sit in.
// The (root) layout fills it with the fixed sidebars; /home fills it with the member's widgets.
export default async function MemberChrome({ user, children }: { user: User; children: React.ReactNode }) {
	const userFollows = user.userdetails
		? await getUserFollowsDAL(user.userdetails.id)
		: { followers: [], following: [] };
	const userLikes = user.userdetails
		? await getUserLikesDAL(user.userdetails.id)
		: [];

	return (
		<div
			className={`${geistSans.variable} font-lvartsmusic-sans lvartsmusic-bg-gradient text-lvartsmusic-foreground`}
		>
			<Initializer followers={userFollows.followers} following={userFollows.following} likes={userLikes}/>
			<TopBar theme="lvartsmusic" user={user}/>
			<main className="mx-auto flex w-full max-w-[1265px] justify-center">
				{children}
			</main>
			<BottomBar theme="lvartsmusic"/>
		</div>
	);
}
