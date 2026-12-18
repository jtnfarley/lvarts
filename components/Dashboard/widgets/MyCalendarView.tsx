'use client'

import { useState } from "react";
import Link from "next/link";
import { createCalendarLink } from "@/app/actions/calendarFeed";
import { easternParts } from "@/lib/cards/text";
import { formatDate } from "@/lib/utils";
import type { CalendarItem, WidgetData } from "@/lib/models/dashboard";

export default function MyCalendarView({ data }: { data: WidgetData['myCalendar'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">My calendar</h2>
			{data.events.length ?
				<ul className="mt-1">
					{data.events.map((event) => <CalendarRow key={event.postId} event={event}/>)}
				</ul>
				:
				<p className="px-4 py-3 text-sm text-lvartsmusic-muted">
					Nothing marked yet. <Link href="/calendar" className="link">Browse events</Link> and click Going or Interested.
				</p>
			}
			<SyncLink hasSyncLink={data.hasSyncLink}/>
		</section>
	);
}

function CalendarRow({ event }: { event: CalendarItem }) {
	const { monthName, day } = easternParts(event.eventDate);

	return (
		<li>
			<Link href={`/post/${event.postId}`} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-black/5 dark:hover:bg-white/10">
				<span className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-lvartsmusic-border py-1 leading-none" aria-hidden="true">
					<span className="text-[10px] font-bold text-lvartsmusic-accent">{monthName}</span>
					<span className="text-lg font-extrabold text-lvartsmusic-foreground">{day}</span>
				</span>
				<span className="min-w-0 flex-1">
					<span className="block truncate text-sm font-bold text-lvartsmusic-foreground">{event.eventName}</span>
					<span className="block truncate text-xs text-lvartsmusic-muted">
						{formatDate(event.eventDate)}{event.venueName ? ` · ${event.venueName}` : ''}
					</span>
				</span>
				{event.status === 'going'
					? <span className="rounded-full bg-lvartsmusic-accent px-2 py-0.5 text-[11px] font-bold text-lvartsmusic-accent-foreground">Going</span>
					: <span className="rounded-full border border-lvartsmusic-accent px-2 py-0.5 text-[11px] font-bold text-lvartsmusic-accent">Interested</span>
				}
			</Link>
		</li>
	);
}

// The private .ics link is shown once, right after it is made; the server keeps only its hash.
function SyncLink({ hasSyncLink }: { hasSyncLink: boolean }) {
	const [hasLink, setHasLink] = useState(hasSyncLink);
	const [url, setUrl] = useState('');
	const [error, setError] = useState('');
	const [working, setWorking] = useState(false);
	const [copied, setCopied] = useState(false);

	const makeLink = async () => {
		if (hasLink && !window.confirm('Make a new link? Your old link will stop working.')) return;
		setWorking(true);
		setError('');
		try {
			const result = await createCalendarLink();
			if (!result.ok) return setError(result.error);
			setUrl(result.url);
			setHasLink(true);
			setCopied(false);
		} catch (linkError) {
			console.error('Making the calendar link failed', linkError);
			setError('That did not work. Please try again.');
		} finally {
			setWorking(false);
		}
	};

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			setCopied(true);
		} catch (copyError) {
			console.error('Copying the calendar link failed', copyError);
			setError('Copying failed; select the link and copy it.');
		}
	};

	return (
		<div className="border-t border-lvartsmusic-border px-4 py-3 text-sm">
			<p className="text-xs text-lvartsmusic-muted">
				Sync these events to Google Calendar, Apple Calendar or Outlook with a private link. Anyone with the link can see them.
			</p>
			{url &&
				<div className="mt-2 flex gap-2">
					<input readOnly value={url} aria-label="Your calendar link" className="min-w-0 flex-1 rounded-md border border-lvartsmusic-border bg-transparent px-2 py-1 text-xs" onFocus={(event) => event.target.select()}/>
					<button type="button" onClick={copy} className="lvartsmusic-pill-outline px-3 text-xs">{copied ? 'Copied' : 'Copy'}</button>
				</div>
			}
			{url && <p className="mt-1 text-xs text-lvartsmusic-muted">Save it now: it won&apos;t be shown again.</p>}
			<button type="button" onClick={makeLink} disabled={working} className="lvartsmusic-pill-outline mt-2 w-full disabled:opacity-50">
				{working ? 'Making link…' : hasLink ? 'Reset link' : 'Get sync link'}
			</button>
			{error && <p role="alert" className="mt-1 text-xs text-rose-500">{error}</p>}
		</div>
	);
}
