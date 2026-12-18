'use client'

import { useEffect, useState } from "react";
import Link from "next/link";
import { priceAndAgeBadges } from "@/lib/events/eventFields";
import { countdownText, directionsUrl } from "@/lib/dashboard/widgets/nextUp/countdown";
import { formatDate } from "@/lib/utils";
import type { WidgetData } from "@/lib/models/dashboard";

const TICK_MS = 30 * 1000;

export default function NextUpView({ data }: { data: WidgetData['nextUp'] }) {
	const { event, serverNow } = data;
	// The server's clock at load time, kept running locally, so a wrong device clock doesn't matter.
	const [offset] = useState(() => new Date(serverNow).getTime() - Date.now());
	const [now, setNow] = useState(() => new Date(serverNow));

	useEffect(() => {
		const tick = () => setNow(new Date(Date.now() + offset));
		tick();
		const interval = setInterval(tick, TICK_MS);
		return () => clearInterval(interval);
	}, [offset]);

	if (!event?.eventdate) {
		return (
			<section className="lvartsmusic-card">
				<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">Next up</h2>
				<p className="px-4 py-3 text-sm text-lvartsmusic-muted">
					Nothing on your calendar. <Link href="/calendar" className="link">Browse events</Link>
				</p>
			</section>
		);
	}

	const badges = priceAndAgeBadges(event);
	const directions = directionsUrl(event.venuename, event.address);

	return (
		<section className="lvartsmusic-card px-4 py-3">
			<h2 className="text-xl font-extrabold text-lvartsmusic-foreground">Next up</h2>
			<p className="mt-1 text-2xl font-extrabold text-lvartsmusic-accent" aria-live="polite">{countdownText(new Date(event.eventdate), now)}</p>
			<Link href={`/post/${event.id}`} className="mt-1 block text-base font-bold text-lvartsmusic-foreground hover:underline">{event.eventname}</Link>
			<p className="text-xs text-lvartsmusic-muted">
				{formatDate(event.eventdate)}{event.venuename ? ` · ${event.venuename}` : ''}
			</p>
			{badges.length > 0 &&
				<div className="mt-2 flex flex-wrap gap-1 text-[11px]">
					{badges.map((badge) => <span key={badge} className="rounded-full border border-lvartsmusic-border px-2 py-0.5 text-lvartsmusic-muted">{badge}</span>)}
				</div>
			}
			<div className="mt-3 flex gap-2">
				{event.ticketurl &&
					<a href={event.ticketurl} target="_blank" rel="noopener noreferrer" className="lvartsmusic-pill-outline flex-1 text-center">Tickets</a>
				}
				{directions &&
					<a href={directions} target="_blank" rel="noopener noreferrer" className="lvartsmusic-pill-outline flex-1 text-center">Directions</a>
				}
			</div>
		</section>
	);
}
