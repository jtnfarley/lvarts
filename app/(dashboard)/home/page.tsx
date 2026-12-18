import {currentUser} from "@/app/data/currentUser";
import Link from "next/link";
import { BiCustomize } from "react-icons/bi";
import AddPostForm from "@/components/forms/AddPostForm"
import Feed from "@/components/Feed";
import RecUsers from '@/components/RecUsers';
import SidebarSearch from "@/components/layout/SidebarSearch";
import WidgetSlot from "@/components/Dashboard/WidgetSlot";
import DashboardEditor from "@/components/Dashboard/DashboardEditor";
import type { Metadata } from 'next';
import { getFeedRow, savePost } from "@/app/data/posts";
import { getDashboardLayout } from "@/app/data/dashboard";
import { loadWidget } from "@/lib/dashboard/loadWidget";
import type { WidgetResult } from "@/lib/dashboard/loadSafely";
import type { LoadedWidget, WidgetKey } from "@/lib/models/dashboard";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: 'Home - Lehigh Vally Arts & Music',
  description: 'Where the good stuff is',
};

export default async function Home({ searchParams }: { searchParams: Promise<{ edit?: string | string[] }> }) {
	const user = await currentUser();

	if (!user?.userdetails) redirect('/');

	const editing = (await searchParams).edit === '1';
	const fetchedAt = new Date(); // taken before the query so the client's catch-up poll can't miss a post
	const [feed, { layout, isDefault }] = await Promise.all([
		getFeedRow(user.userdetails, 0, undefined, true),
		getDashboardLayout(user.userdetails.id),
	]);

	const googleMapsApiKey = process.env.GOOGLE_MAPS; //has to be handled on the server

	const center = (
		<>
			<div className='lvartsmusic-card mb-4 p-4 xl:hidden'>
				<h2 className="mb-2 text-xl font-extrabold text-lvartsmusic-foreground">Who to follow</h2>
				<RecUsers/>
			</div>
			<div>
				<AddPostForm user={user} posttype='post' edited={false} savePost={savePost} />
			</div>
			<div>
				<Feed feed={feed} fetchedAt={fetchedAt} user={user} getFeedRow={getFeedRow} googleMapsApiKey={googleMapsApiKey}/>
			</div>
		</>
	);

	if (editing) {
		// The editor holds every placed widget's data, so they all load up front here.
		const placed = [...layout.left, ...layout.right];
		const loaded = await Promise.all(placed.map((widget) => loadWidget(widget, user)));
		const initialResults: Partial<Record<WidgetKey, WidgetResult<LoadedWidget>>> = {};
		placed.forEach((widget, index) => { initialResults[widget.key] = loaded[index]; });

		return (
			<DashboardEditor initialLayout={layout} initialIsDefault={isDefault} initialResults={initialResults} viewer={user}>
				{center}
			</DashboardEditor>
		);
	}

	// The columns keep the sidebars' classes: hidden below lg (left) and xl (right), as before.
	return (
		<>
			<section className="sticky top-16 hidden h-[calc(100vh-4rem)] w-[300px] shrink-0 flex-col justify-between overflow-y-auto pt-4 pb-[100px] pr-6 lg:flex">
				<div className="flex min-h-0 w-full flex-1 flex-col gap-4">
					{layout.left.map((widget) => <WidgetSlot key={widget.key} widget={widget} viewer={user}/>)}
					<Link href="/home?edit=1" className="flex items-center justify-center gap-2 text-sm text-lvartsmusic-muted hover:text-lvartsmusic-foreground">
						<BiCustomize aria-hidden="true"/> Customize home
					</Link>
				</div>
			</section>
			<section className="main-container">
				<div className="flex flex-col min-h-screen w-full ">
					{center}
				</div>
			</section>
			<aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-87.5 shrink-0 flex-col gap-4 overflow-y-auto pt-4 pb-[130px] pl-6 xl:flex">
				<SidebarSearch />
				{layout.right.map((widget) => <WidgetSlot key={widget.key} widget={widget} viewer={user}/>)}
			</aside>
		</>
	);
}
