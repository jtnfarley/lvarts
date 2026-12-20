import { z } from 'zod';
import type { DashboardArea, DashboardLayout, PlacedWidget } from '@/lib/models/dashboard';
import { DEFAULT_LAYOUT } from './defaultLayout';
import { isWidgetKey, WIDGETS } from './widgets';

export const MAX_WIDGETS_PER_COLUMN = 12;

export type StoredWidgetRow = {
	widgetkey: string;
	area: string;
	position: number;
	config: unknown;
};

const isArea = (value: string): value is DashboardArea => value === 'left' || value === 'right';

// Turns a member's stored rows into a layout. No rows means the default layout. Rows for
// widgets that no longer exist or aren't available are dropped, and each config is re-parsed,
// so a stale or hand-edited row can't reach a widget's load.
export const layoutFromRows = (rows: StoredWidgetRow[]): DashboardLayout => {
	if (rows.length === 0) return DEFAULT_LAYOUT;

	const layout: DashboardLayout = { left: [], right: [] };
	const seen = new Set<string>();
	const ordered = [...rows].sort((a, b) => a.position - b.position);

	for (const row of ordered) {
		const widget = parsePlacedWidget(row.widgetkey, row.config);
		if (!widget || !isArea(row.area) || seen.has(widget.key)) continue;

		seen.add(widget.key);
		layout[row.area].push(widget);
	}

	return layout;
};

const columnSchema = z.array(z.object({ key: z.string(), config: z.unknown() }));
const layoutSchema = z.object({ left: columnSchema, right: columnSchema });

export type LayoutCheck = { ok: true; layout: DashboardLayout } | { ok: false; error: string };

// Checks a layout sent by the browser before it is saved: known and available widgets only,
// each placed once, at most MAX_WIDGETS_PER_COLUMN per column, every config re-parsed.
export const parseLayoutForSave = (input: unknown): LayoutCheck => {
	const parsed = layoutSchema.safeParse(input);
	if (!parsed.success) return { ok: false, error: 'That layout is not valid.' };

	const layout: DashboardLayout = { left: [], right: [] };
	const seen = new Set<string>();

	for (const area of ['left', 'right'] as const) {
		const column = parsed.data[area];
		if (column.length > MAX_WIDGETS_PER_COLUMN) {
			return { ok: false, error: `A column can hold at most ${MAX_WIDGETS_PER_COLUMN} widgets.` };
		}

		for (const entry of column) {
			const widget = parsePlacedWidget(entry.key, entry.config);
			if (!widget) return { ok: false, error: 'That layout has a widget that is not available.' };
			if (seen.has(widget.key)) return { ok: false, error: 'Each widget can be placed only once.' };

			seen.add(widget.key);
			layout[area].push(widget);
		}
	}

	return { ok: true, layout };
};

// A widget key and config from the browser, or null when the key is unknown or unavailable.
// The config always goes through the widget's parseConfig, so a forged one can't reach a load.
export const parsePlacedWidget = (key: unknown, config: unknown): PlacedWidget | null => {
	if (!isWidgetKey(key) || !WIDGETS[key].available()) return null;
	// One case per widget so each key stays paired with its own config type.
	switch (key) {
		case 'profile': return { key, config: WIDGETS.profile.parseConfig(config) };
		case 'weather': return { key, config: WIDGETS.weather.parseConfig(config) };
		case 'upcomingEvents': return { key, config: WIDGETS.upcomingEvents.parseConfig(config) };
		case 'whoToFollow': return { key, config: WIDGETS.whoToFollow.parseConfig(config) };
		case 'yourPages': return { key, config: WIDGETS.yourPages.parseConfig(config) };
		case 'myCalendar': return { key, config: WIDGETS.myCalendar.parseConfig(config) };
		case 'likedArt': return { key, config: WIDGETS.likedArt.parseConfig(config) };
		case 'headsUp': return { key, config: WIDGETS.headsUp.parseConfig(config) };
		case 'radioToLive': return { key, config: WIDGETS.radioToLive.parseConfig(config) };
		case 'nextUp': return { key, config: WIDGETS.nextUp.parseConfig(config) };
		case 'planUsage': return { key, config: WIDGETS.planUsage.parseConfig(config) };
	}
};

export type WidgetRowInput = { widgetkey: string; area: DashboardArea; position: number; config: PlacedWidget['config'] };

export const layoutToRows = (layout: DashboardLayout): WidgetRowInput[] =>
	(['left', 'right'] as const).flatMap((area) =>
		layout[area].map((widget, position) => ({ widgetkey: widget.key, area, position, config: widget.config })));
