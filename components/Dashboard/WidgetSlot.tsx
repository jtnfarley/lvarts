import { Suspense } from "react";
import { loadWidget } from "@/lib/dashboard/loadWidget";
import type { PlacedWidget } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import WidgetView from "./WidgetView";

async function LoadedWidgetSlot({ widget, viewer }: { widget: PlacedWidget; viewer: User }) {
	const result = await loadWidget(widget, viewer);

	if (!result.ok) {
		return (
			<section className="lvartsmusic-card px-4 py-3 text-sm text-lvartsmusic-muted">
				This widget couldn&apos;t load.
			</section>
		);
	}

	return <WidgetView widget={result.data} viewer={viewer}/>;
}

// Each widget streams in on its own, so a slow one doesn't hold up the rest of the page.
export default function WidgetSlot({ widget, viewer }: { widget: PlacedWidget; viewer: User }) {
	return (
		<Suspense fallback={<div className="lvartsmusic-card h-32 animate-pulse" aria-hidden="true"/>}>
			<LoadedWidgetSlot widget={widget} viewer={viewer}/>
		</Suspense>
	);
}
