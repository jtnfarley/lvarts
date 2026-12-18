import Link from "next/link";
import YourPagesList from "@/components/Pages/YourPagesList";
import type { WidgetData } from "@/lib/models/dashboard";

export default function YourPagesView({ data: pages }: { data: WidgetData['yourPages'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				<Link href="/pages">Your pages</Link>
			</h2>
			<div className="px-4 py-3">
				<YourPagesList pages={pages}/>
				<Link href="/pages/new" className="lvartsmusic-pill-outline mt-3 block w-full text-center">
					+ Create a page
				</Link>
			</div>
		</section>
	);
}
