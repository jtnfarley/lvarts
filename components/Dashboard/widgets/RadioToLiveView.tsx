import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { WidgetData } from "@/lib/models/dashboard";

export default function RadioToLiveView({ data: shows }: { data: WidgetData['radioToLive'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">Radio to live</h2>
			{shows.length ?
				<ul className="mt-1">
					{shows.map((show) => (
						<li key={`${show.postId}-${show.pageHandle}`} className="px-4 py-2 text-sm text-lvartsmusic-foreground">
							<Link href={`/p/${show.pageHandle}`} className="font-bold hover:underline">{show.pageName}</Link>
							{' plays '}
							<Link href={`/post/${show.postId}`} className="hover:underline">
								{show.venueName ?? 'a show'}, {formatDate(show.eventDate)}
							</Link>
							<span className="block text-xs text-lvartsmusic-muted">
								You hearted {show.heartedTracks} of their tracks.
							</span>
						</li>
					))}
				</ul>
				:
				<p className="px-4 py-3 text-sm text-lvartsmusic-muted">
					No upcoming shows from artists you hearted on the radio. Tap the heart on the radio player when you like a track.
				</p>
			}
		</section>
	);
}
