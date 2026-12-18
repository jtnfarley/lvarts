import type { DashboardArea, DashboardLayout, PlacedWidget, WidgetKey } from '@/lib/models/dashboard';
import { MAX_WIDGETS_PER_COLUMN, parsePlacedWidget } from './layout';
import { isWidgetKey, WIDGETS } from './widgets';

// Pure moves for the editor's draft layout. Each returns a new layout and leaves the old one alone.

export const otherArea = (area: DashboardArea): DashboardArea => (area === 'left' ? 'right' : 'left');

export const findWidget = (layout: DashboardLayout, key: WidgetKey): { area: DashboardArea; index: number } | null => {
	for (const area of ['left', 'right'] as const) {
		const index = layout[area].findIndex((widget) => widget.key === key);
		if (index !== -1) return { area, index };
	}
	return null;
};

export const isColumnFull = (layout: DashboardLayout, area: DashboardArea): boolean =>
	layout[area].length >= MAX_WIDGETS_PER_COLUMN;

// Puts the widget at index in area (clamped), taking it out of wherever it was.
export const moveWidgetTo = (layout: DashboardLayout, key: WidgetKey, area: DashboardArea, index: number): DashboardLayout => {
	const from = findWidget(layout, key);
	if (!from) return layout;
	if (from.area !== area && isColumnFull(layout, area)) return layout;

	const widget = layout[from.area][from.index];
	const next: DashboardLayout = { left: [...layout.left], right: [...layout.right] };
	next[from.area].splice(from.index, 1);
	const target = Math.max(0, Math.min(index, next[area].length));
	next[area].splice(target, 0, widget);
	return next;
};

export const moveWidgetBy = (layout: DashboardLayout, key: WidgetKey, delta: -1 | 1): DashboardLayout => {
	const from = findWidget(layout, key);
	return from ? moveWidgetTo(layout, key, from.area, from.index + delta) : layout;
};

// Goes to the end of the other column.
export const moveToOtherColumn = (layout: DashboardLayout, key: WidgetKey): DashboardLayout => {
	const from = findWidget(layout, key);
	if (!from) return layout;
	const area = otherArea(from.area);
	return moveWidgetTo(layout, key, area, layout[area].length);
};

export const removeWidget = (layout: DashboardLayout, key: WidgetKey): DashboardLayout => ({
	left: layout.left.filter((widget) => widget.key !== key),
	right: layout.right.filter((widget) => widget.key !== key),
});

// Adds a widget to the end of a column with its default settings.
export const addWidget = (layout: DashboardLayout, key: WidgetKey, area: DashboardArea): DashboardLayout => {
	if (findWidget(layout, key) || isColumnFull(layout, area)) return layout;
	const widget = parsePlacedWidget(key, WIDGETS[key].defaultConfig);
	if (!widget) return layout;
	return { ...layout, [area]: [...layout[area], widget] };
};

// The library: widgets that are available and not already placed, in registry order.
export const unplacedWidgets = (layout: DashboardLayout): WidgetKey[] =>
	Object.keys(WIDGETS).filter(isWidgetKey).filter((key) => WIDGETS[key].available() && !findWidget(layout, key));

// Swaps in new settings for a placed widget, keeping its place.
export const replaceWidget = (layout: DashboardLayout, widget: PlacedWidget): DashboardLayout => ({
	left: layout.left.map((placed) => (placed.key === widget.key ? widget : placed)),
	right: layout.right.map((placed) => (placed.key === widget.key ? widget : placed)),
});
