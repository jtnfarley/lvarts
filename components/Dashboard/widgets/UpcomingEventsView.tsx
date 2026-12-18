import Link from "next/link";
import { BiCalendar } from "react-icons/bi";
import { formatDate } from "@/lib/utils";
import type { WidgetData } from "@/lib/models/dashboard";

export default function UpcomingEventsView({ data: events }: { data: WidgetData['upcomingEvents'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				<Link href="/calendar" className="flex items-center gap-2" title="View the event calendar">
					Upcoming Events
					<BiCalendar className="text-2xl" aria-hidden="true" />
				</Link>
			</h2>
			{events.length ?
				<div className="mt-1">
					{events.map((event) => (
						<Link
							key={event.id}
							href={`/post/${event.id}`}
							className="block px-4 py-3 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
						>
							<div className="truncate text-sm font-bold text-lvartsmusic-foreground">{event.eventname}</div>
							<div className="truncate text-xs text-lvartsmusic-muted">{formatDate(event.eventdate)}</div>
							{event.venuename &&
								<div className="truncate text-xs text-lvartsmusic-muted">@ {event.venuename}</div>
							}
						</Link>
					))}
				</div>
				:
				<div className="px-4 py-3 text-sm text-lvartsmusic-muted">
					No upcoming events yet — be the first to post one.
				</div>
			}
		</section>
	);
}
