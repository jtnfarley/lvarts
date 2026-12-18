import { isGenre, type Genre } from '@/constants/genres';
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

export const MAX_WIDGET_GENRES = 3;
export const EVENT_COUNT = { min: 3, max: 10 } as const;
export const SUGGESTION_COUNT = { min: 3, max: 6 } as const;

const always = () => true;
const noSettings = () => ({});

const fieldsOf = (raw: unknown): Record<string, unknown> =>
	typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? { ...raw } : {};

const booleanOr = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
	allowed.find((option) => option === value) ?? fallback;

const integerIn = (value: unknown, { min, max }: { min: number; max: number }, fallback: number): number =>
	Number.isInteger(value) && typeof value === 'number' && value >= min && value <= max ? value : fallback;

const genresFrom = (value: unknown): Genre[] =>
	Array.isArray(value) ? [...new Set(value.filter(isGenre))].slice(0, MAX_WIDGET_GENRES) : [];

const PROFILE_DEFAULTS: WidgetConfigs['profile'] = { showBio: true, showPostCount: true, showLinks: true };

const EVENTS_DEFAULTS: WidgetConfigs['upcomingEvents'] = {
	source: 'all',
	free: false,
	under20: false,
	allAges: false,
	genres: [],
	view: 'list',
	count: 5,
};

const SUGGEST_DEFAULTS: WidgetConfigs['whoToFollow'] = { suggest: 'both', count: 5 };

export const WIDGETS: { [K in WidgetKey]: WidgetDef<K> } = {
	profile: {
		title: 'Your profile',
		description: 'Your avatar, follower counts, bio and links.',
		sourceLabel: 'Your profile',
		available: always,
		defaultConfig: PROFILE_DEFAULTS,
		parseConfig: (raw) => {
			const fields = fieldsOf(raw);
			return {
				showBio: booleanOr(fields.showBio, PROFILE_DEFAULTS.showBio),
				showPostCount: booleanOr(fields.showPostCount, PROFILE_DEFAULTS.showPostCount),
				showLinks: booleanOr(fields.showLinks, PROFILE_DEFAULTS.showLinks),
			};
		},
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
		description: 'Events from the calendar, your plans or pages you follow, as a list or a month.',
		sourceLabel: 'Event calendar',
		available: always,
		defaultConfig: EVENTS_DEFAULTS,
		parseConfig: (raw) => {
			const fields = fieldsOf(raw);
			return {
				source: oneOf(fields.source, ['all', 'mine', 'followedPages'], EVENTS_DEFAULTS.source),
				free: booleanOr(fields.free, EVENTS_DEFAULTS.free),
				under20: booleanOr(fields.under20, EVENTS_DEFAULTS.under20),
				allAges: booleanOr(fields.allAges, EVENTS_DEFAULTS.allAges),
				genres: genresFrom(fields.genres),
				view: oneOf(fields.view, ['list', 'month'], EVENTS_DEFAULTS.view),
				count: integerIn(fields.count, EVENT_COUNT, EVENTS_DEFAULTS.count),
			};
		},
	},
	whoToFollow: {
		title: 'Who to follow',
		description: 'Members and pages you might like to follow.',
		sourceLabel: 'Members and pages',
		available: always,
		defaultConfig: SUGGEST_DEFAULTS,
		parseConfig: (raw) => {
			const fields = fieldsOf(raw);
			return {
				suggest: oneOf(fields.suggest, ['people', 'pages', 'both'], SUGGEST_DEFAULTS.suggest),
				count: integerIn(fields.count, SUGGESTION_COUNT, SUGGEST_DEFAULTS.count),
			};
		},
	},
	yourPages: {
		title: 'Your pages',
		description: 'The pages you own or manage, and a shortcut to create one.',
		sourceLabel: 'Your pages',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
};

export const isWidgetKey = (value: unknown): value is WidgetKey =>
	typeof value === 'string' && Object.hasOwn(WIDGETS, value);
