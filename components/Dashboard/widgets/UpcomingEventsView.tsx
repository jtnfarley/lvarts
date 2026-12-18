'use client'

import { useState } from "react";
import Link from "next/link";
import { BiCalendar } from "react-icons/bi";
import { cn, formatDate } from "@/lib/utils";
import { priceAndAgeBadges } from "@/lib/events/eventFields";
import { easternDayOfMonth, monthGrid, type CalendarMonth } from "@/lib/dashboard/widgets/upcomingEvents/month";
import type { UpcomingEventItem, WidgetConfigs, WidgetData } from "@/lib/models/dashboard";

type Props = { data: WidgetData['upcomingEvents']; config: WidgetConfigs['upcomingEvents'] };

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const EMPTY_MESSAGES: Record<WidgetConfigs['upcomingEvents']['source'], string> = {
	all: 'No upcoming events yet — be the first to post one.',
	mine: 'Nothing marked yet. Click Going or Interested on an event to see it here.',
	followedPages: 'No upcoming events from pages you follow.',
};

export default function UpcomingEventsView({ data, config }: Props) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				<Link href="/calendar" className="flex items-center gap-2" title="View the event calendar">
					Upcoming Events
					<BiCalendar className="text-2xl" aria-hidden="true" />
				</Link>
			</h2>
			{data.month ?
				<MonthView month={data.month} events={data.events}/>
				: data.events.length ?
				<div className="mt-1">
					{data.events.map((event) => <EventRow key={event.id} event={event}/>)}
				</div>
				:
				<div className="px-4 py-3 text-sm text-lvartsmusic-muted">{EMPTY_MESSAGES[config.source]}</div>
			}
		</section>
	);
}

function EventRow({ event }: { event: UpcomingEventItem }) {
	const badges = priceAndAgeBadges(event);

	return (
		<Link
			href={`/post/${event.id}`}
			className="block px-4 py-3 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
		>
			<div className="truncate text-sm font-bold text-lvartsmusic-foreground">{event.eventname}</div>
			<div className="truncate text-xs text-lvartsmusic-muted">{formatDate(event.eventdate)}</div>
			{event.venuename &&
				<div className="truncate text-xs text-lvartsmusic-muted">@ {event.venuename}</div>
			}
			{(badges.length > 0 || event.rsvp) &&
				<div className="mt-1 flex flex-wrap gap-1 text-[11px]">
					{event.rsvp && <RsvpChip status={event.rsvp}/>}
					{badges.map((badge) => (
						<span key={badge} className="rounded-full border border-lvartsmusic-border px-2 py-0.5 text-lvartsmusic-muted">{badge}</span>
					))}
				</div>
			}
		</Link>
	);
}

function RsvpChip({ status }: { status: 'going' | 'interested' }) {
	return status === 'going'
		? <span className="rounded-full bg-lvartsmusic-accent px-2 py-0.5 font-bold text-lvartsmusic-accent-foreground">Going</span>
		: <span className="rounded-full border border-lvartsmusic-accent px-2 py-0.5 font-bold text-lvartsmusic-accent">Interested</span>;
}

// A mini calendar: days with events are buttons; Going days are filled, Interested days outlined.
function MonthView({ month, events }: { month: CalendarMonth; events: UpcomingEventItem[] }) {
	const [selectedDay, setSelectedDay] = useState<number | null>(null);

	const eventsByDay = new Map<number, UpcomingEventItem[]>();
	for (const event of events) {
		if (!event.eventdate) continue;
		const day = easternDayOfMonth(event.eventdate);
		eventsByDay.set(day, [...(eventsByDay.get(day) ?? []), event]);
	}
	const dayEvents = selectedDay ? eventsByDay.get(selectedDay) ?? [] : [];

	return (
		<div className="px-4 pb-3 pt-2">
			<p className="mb-2 text-sm font-bold text-lvartsmusic-foreground">{MONTH_NAMES[month.month - 1]} {month.year}</p>
			<table className="w-full table-fixed text-center text-xs">
				<thead>
					<tr className="text-lvartsmusic-muted">
						{WEEKDAY_INITIALS.map((initial, index) => <th key={index} scope="col" className="pb-1 font-normal">{initial}</th>)}
					</tr>
				</thead>
				<tbody>
					{monthGrid(month).map((week, weekIndex) => (
						<tr key={weekIndex}>
							{week.map((day, dayIndex) => (
								<td key={dayIndex} className="p-0.5">
									{day && <DayCell day={day} events={eventsByDay.get(day) ?? []} selected={day === selectedDay} onSelect={setSelectedDay}/>}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
			{selectedDay &&
				<div className="mt-2 border-t border-lvartsmusic-border">
					{dayEvents.map((event) => <EventRow key={event.id} event={event}/>)}
				</div>
			}
			{!events.length && <p className="mt-2 text-sm text-lvartsmusic-muted">No events this month.</p>}
		</div>
	);
}

type DayCellProps = { day: number; events: UpcomingEventItem[]; selected: boolean; onSelect: (day: number | null) => void };

function DayCell({ day, events, selected, onSelect }: DayCellProps) {
	if (!events.length) return <span className="block py-1 text-lvartsmusic-muted">{day}</span>;

	const going = events.some((event) => event.rsvp === 'going');
	const interested = !going && events.some((event) => event.rsvp === 'interested');
	const label = `${day}: ${events.length} ${events.length === 1 ? 'event' : 'events'}${going ? ', you are going' : interested ? ', you are interested' : ''}`;

	return (
		<button
			type="button"
			onClick={() => onSelect(selected ? null : day)}
			aria-pressed={selected}
			aria-label={label}
			className={cn(
				"block w-full rounded-full py-1 font-bold text-lvartsmusic-foreground underline decoration-dotted underline-offset-2",
				going && "bg-lvartsmusic-accent text-lvartsmusic-accent-foreground no-underline",
				interested && "border border-lvartsmusic-accent no-underline",
				selected && "ring-2 ring-lvartsmusic-accent-highlight",
			)}
		>
			{day}
		</button>
	);
}
