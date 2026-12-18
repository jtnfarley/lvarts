'use client'

import { GENRES, isGenre } from "@/constants/genres";
import { isMedium, MEDIUMS } from "@/constants/mediums";
import { EVENT_COUNT, MAX_WIDGET_GENRES, SUGGESTION_COUNT } from "@/lib/dashboard/widgets";
import type { PlacedWidget, WidgetConfigs, WidgetKey } from "@/lib/models/dashboard";
import { cn } from "@/lib/utils";

const WITH_SETTINGS: readonly WidgetKey[] = ['profile', 'upcomingEvents', 'whoToFollow', 'myCalendar', 'likedArt', 'radioToLive'];

export const hasSettings = (key: WidgetKey): boolean => WITH_SETTINGS.includes(key);

// The settings form for one widget, shown inline under its toolbar in the editor.
export default function WidgetSettings({ widget, onChange }: { widget: PlacedWidget; onChange: (widget: PlacedWidget) => void }) {
	switch (widget.key) {
		case 'profile':
			return <ProfileSettings config={widget.config} onChange={(config) => onChange({ key: 'profile', config })}/>;
		case 'upcomingEvents':
			return <UpcomingEventsSettings config={widget.config} onChange={(config) => onChange({ key: 'upcomingEvents', config })}/>;
		case 'whoToFollow':
			return <WhoToFollowSettings config={widget.config} onChange={(config) => onChange({ key: 'whoToFollow', config })}/>;
		case 'myCalendar':
			return <MyCalendarSettings config={widget.config} onChange={(config) => onChange({ key: 'myCalendar', config })}/>;
		case 'likedArt':
			return <LikedArtSettings config={widget.config} onChange={(config) => onChange({ key: 'likedArt', config })}/>;
		case 'radioToLive':
			return <RadioToLiveSettings config={widget.config} onChange={(config) => onChange({ key: 'radioToLive', config })}/>;
		default:
			return null;
	}
}

type SettingsProps<K extends WidgetKey> = { config: WidgetConfigs[K]; onChange: (config: WidgetConfigs[K]) => void };

function Pill({ pressed, onClick, disabled, children }: { pressed: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={onClick}
			disabled={disabled}
			className={cn(
				"rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-40",
				pressed ? "border-lvartsmusic-accent bg-lvartsmusic-accent text-lvartsmusic-accent-foreground" : "border-lvartsmusic-border text-lvartsmusic-foreground",
			)}
		>
			{children}
		</button>
	);
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<fieldset className="flex flex-col gap-1">
			<legend className="mb-1 text-xs font-bold uppercase tracking-wide text-lvartsmusic-muted">{label}</legend>
			<div className="flex flex-wrap gap-1">{children}</div>
		</fieldset>
	);
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<label className="flex items-center gap-2 text-sm text-lvartsmusic-foreground">
			<input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)}/>
			{label}
		</label>
	);
}

function CountSelect({ label, value, range, onChange }: { label: string; value: number; range: { min: number; max: number }; onChange: (value: number) => void }) {
	const options = Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index);
	return (
		<label className="flex items-center gap-2 text-sm text-lvartsmusic-foreground">
			{label}
			<select
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="rounded-md border border-lvartsmusic-border bg-lvartsmusic-card px-2 py-1"
			>
				{options.map((option) => <option key={option} value={option}>{option}</option>)}
			</select>
		</label>
	);
}

function ProfileSettings({ config, onChange }: SettingsProps<'profile'>) {
	return (
		<div className="flex flex-col gap-1">
			<Checkbox label="Show bio" checked={config.showBio} onChange={(showBio) => onChange({ ...config, showBio })}/>
			<Checkbox label="Show post count" checked={config.showPostCount} onChange={(showPostCount) => onChange({ ...config, showPostCount })}/>
			<Checkbox label="Show links" checked={config.showLinks} onChange={(showLinks) => onChange({ ...config, showLinks })}/>
		</div>
	);
}

const SOURCES = [['all', 'All events'], ['mine', 'My plans'], ['followedPages', 'Pages I follow']] as const;
const FILTERS = [['free', 'Free'], ['under20', 'Under $20'], ['allAges', 'All ages']] as const;

function UpcomingEventsSettings({ config, onChange }: SettingsProps<'upcomingEvents'>) {
	const toggleGenre = (genre: string) => {
		if (!isGenre(genre)) return;
		const genres = config.genres.includes(genre)
			? config.genres.filter((chosen) => chosen !== genre)
			: [...config.genres, genre];
		onChange({ ...config, genres });
	};
	const genresFull = config.genres.length >= MAX_WIDGET_GENRES;

	return (
		<div className="flex flex-col gap-3">
			<Group label="Show">
				{SOURCES.map(([source, label]) => (
					<Pill key={source} pressed={config.source === source} onClick={() => onChange({ ...config, source })}>{label}</Pill>
				))}
			</Group>
			<Group label="Only">
				{FILTERS.map(([filter, label]) => (
					<Pill key={filter} pressed={config[filter]} onClick={() => onChange({ ...config, [filter]: !config[filter] })}>{label}</Pill>
				))}
			</Group>
			<Group label={`Genres (up to ${MAX_WIDGET_GENRES})`}>
				{Object.entries(GENRES).map(([genre, label]) => {
					const chosen = config.genres.some((value) => value === genre);
					return (
						<Pill key={genre} pressed={chosen} disabled={!chosen && genresFull} onClick={() => toggleGenre(genre)}>{label}</Pill>
					);
				})}
			</Group>
			<Group label="View">
				<Pill pressed={config.view === 'list'} onClick={() => onChange({ ...config, view: 'list' })}>List</Pill>
				<Pill pressed={config.view === 'month'} onClick={() => onChange({ ...config, view: 'month' })}>Month</Pill>
			</Group>
			{config.view === 'list' &&
				<CountSelect label="Events to show" value={config.count} range={EVENT_COUNT} onChange={(count) => onChange({ ...config, count })}/>
			}
		</div>
	);
}

const SUGGESTS = [['both', 'People and pages'], ['people', 'People'], ['pages', 'Pages']] as const;

function WhoToFollowSettings({ config, onChange }: SettingsProps<'whoToFollow'>) {
	return (
		<div className="flex flex-col gap-3">
			<Group label="Suggest">
				{SUGGESTS.map(([suggest, label]) => (
					<Pill key={suggest} pressed={config.suggest === suggest} onClick={() => onChange({ ...config, suggest })}>{label}</Pill>
				))}
			</Group>
			<CountSelect label="How many" value={config.count} range={SUGGESTION_COUNT} onChange={(count) => onChange({ ...config, count })}/>
		</div>
	);
}

function MyCalendarSettings({ config, onChange }: SettingsProps<'myCalendar'>) {
	return (
		<div className="flex flex-col gap-3">
			<Group label="Show">
				<Pill pressed={config.include === 'both'} onClick={() => onChange({ ...config, include: 'both' })}>Going and Interested</Pill>
				<Pill pressed={config.include === 'going'} onClick={() => onChange({ ...config, include: 'going' })}>Going only</Pill>
			</Group>
			<CountSelect label="Events to show" value={config.count} range={EVENT_COUNT} onChange={(count) => onChange({ ...config, count })}/>
			<p className="text-xs text-lvartsmusic-muted">Your calendar sync link follows the Show setting once you save.</p>
		</div>
	);
}

function LikedArtSettings({ config, onChange }: SettingsProps<'likedArt'>) {
	return (
		<div className="flex flex-col gap-3">
			<label className="flex items-center gap-2 text-sm text-lvartsmusic-foreground">
				Medium
				<select
					value={config.medium}
					onChange={(event) => {
						const medium = event.target.value;
						onChange({ ...config, medium: isMedium(medium) ? medium : 'all' });
					}}
					className="rounded-md border border-lvartsmusic-border bg-lvartsmusic-card px-2 py-1"
				>
					<option value="all">All</option>
					{Object.entries(MEDIUMS).map(([medium, label]) => <option key={medium} value={medium}>{label}</option>)}
				</select>
			</label>
			<p className="text-xs text-lvartsmusic-muted">A medium only matches posts made as a visual artist page.</p>
			<Group label="Images">
				<Pill pressed={config.count === 6} onClick={() => onChange({ ...config, count: 6 })}>6</Pill>
				<Pill pressed={config.count === 9} onClick={() => onChange({ ...config, count: 9 })}>9</Pill>
			</Group>
		</div>
	);
}

function RadioToLiveSettings({ config, onChange }: SettingsProps<'radioToLive'>) {
	return (
		<Group label="Shows in the next">
			{([30, 60, 90] as const).map((withinDays) => (
				<Pill key={withinDays} pressed={config.withinDays === withinDays} onClick={() => onChange({ withinDays })}>{withinDays} days</Pill>
			))}
		</Group>
	);
}
