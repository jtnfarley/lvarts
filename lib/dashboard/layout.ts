import type { DashboardArea, DashboardLayout, PlacedWidget } from '@/lib/models/dashboard';
import { DEFAULT_LAYOUT } from './defaultLayout';
import { isWidgetKey, WIDGETS } from './widgets';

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
		if (!isWidgetKey(row.widgetkey) || !isArea(row.area) || seen.has(row.widgetkey)) continue;
		if (!WIDGETS[row.widgetkey].available()) continue;

		seen.add(row.widgetkey);
		const widget: PlacedWidget = { key: row.widgetkey, config: WIDGETS[row.widgetkey].parseConfig(row.config) };
		layout[row.area].push(widget);
	}

	return layout;
};
