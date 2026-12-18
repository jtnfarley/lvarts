import type { WidgetConfigs, WidgetKey } from '@/lib/models/dashboard';

// What the editor and the save check need to know about each widget. Plain data and pure
// functions only, so it is safe in the browser and in tests. Loading lives in ./widgets/<key>/load.ts.
type WidgetDef<K extends WidgetKey> = {
	title: string;
	description: string;
	sourceLabel: string;
	available: () => boolean;
	defaultConfig: WidgetConfigs[K];
	// Tolerant: unknown keys are dropped and bad values fall back to the defaults.
	parseConfig: (raw: unknown) => WidgetConfigs[K];
};

const always = () => true;
const noSettings = () => ({});

export const WIDGETS: { [K in WidgetKey]: WidgetDef<K> } = {
	profile: {
		title: 'Your profile',
		description: 'Your avatar, follower counts, bio and links.',
		sourceLabel: 'Your profile',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
	weather: {
		title: 'Current Weather',
		description: 'The weather in Bethlehem right now.',
		sourceLabel: 'Open-Meteo',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
	upcomingEvents: {
		title: 'Upcoming Events',
		description: 'The next events on the calendar.',
		sourceLabel: 'Event calendar',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
	whoToFollow: {
		title: 'Who to follow',
		description: 'Members you might like to follow.',
		sourceLabel: 'Members',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
};

export const isWidgetKey = (value: unknown): value is WidgetKey =>
	typeof value === 'string' && Object.hasOwn(WIDGETS, value);
