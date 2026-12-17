import { isLoggedIn } from "@/app/data/currentUser";
import TopBar from "@/components/layout/TopBar";
import BottomBar from "@/components/layout/BottomBar";
import UserDetails from "@/lib/models/userDetails";

// Pages are public, so this shell (like the calendar's) works signed out.
export default async function PagesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	let user = await isLoggedIn();

	user ??= {
		userdetails: {} as UserDetails,
		anonymous: true,
		id: 0,
		createdat: new Date(),
		updatedat: new Date()
	};

	return (
		<div className="min-h-screen lvartsmusic-bg-gradient text-lvartsmusic-foreground">
			<TopBar theme="lvartsmusic" user={user}/>
			<main className="mx-auto w-full max-w-3xl p-3 pb-24 md:p-5">
				{children}
			</main>
			<BottomBar theme="lvartsmusic"/>
		</div>
	);
}
