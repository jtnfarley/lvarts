import { isGenre, type Genre } from '@/constants/genres';
import { isMedium } from '@/constants/mediums';
import { SHOW_LINEUP, SHOW_MEMBERSHIPS } from '@/constants/features';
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

const oneOf = <T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T =>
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

const CALENDAR_DEFAULTS: WidgetConfigs['myCalendar'] = { include: 'both', count: 5 };
const ART_DEFAULTS: WidgetConfigs['likedArt'] = { medium: 'all', count: 6 };
const RADIO_DEFAULTS: WidgetConfigs['radioToLive'] = { withinDays: 60 };

// A timestamp the browser sent back; anything that isn't a valid date means "never dismissed".
const isoTimeOrNull = (value: unknown): string | null =>
	typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;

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
	myCalendar: {
		title: 'My calendar',
		description: 'Your upcoming Going and Interested events, with a link to sync them to your calendar app.',
		sourceLabel: 'Your Going and Interested',
		available: always,
		defaultConfig: CALENDAR_DEFAULTS,
		parseConfig: (raw) => {
			const fields = fieldsOf(raw);
			return {
				include: oneOf(fields.include, ['going', 'both'], CALENDAR_DEFAULTS.include),
				count: integerIn(fields.count, EVENT_COUNT, CALENDAR_DEFAULTS.count),
			};
		},
	},
	likedArt: {
		title: 'Liked art wall',
		description: 'A grid of the images you liked, newest first.',
		sourceLabel: 'Your likes',
		available: always,
		defaultConfig: ART_DEFAULTS,
		parseConfig: (raw) => {
			const fields = fieldsOf(raw);
			return {
				medium: isMedium(fields.medium) ? fields.medium : ART_DEFAULTS.medium,
				count: oneOf(fields.count, [6, 9], ART_DEFAULTS.count),
			};
		},
	},
	headsUp: {
		title: 'Heads up',
		description: 'Changes to events you marked: sold out, new price, new time, new venue, new acts.',
		sourceLabel: 'Your Going and Interested',
		available: always,
		defaultConfig: { dismissedBefore: null },
		parseConfig: (raw) => ({ dismissedBefore: isoTimeOrNull(fieldsOf(raw).dismissedBefore) }),
	},
	radioToLive: {
		title: 'Radio to live',
		description: 'Artists you hearted on the radio who have a show coming up.',
		sourceLabel: 'Your radio hearts',
		// Shows are found through event lineups, which members can't fill in yet.
		available: () => SHOW_LINEUP,
		defaultConfig: RADIO_DEFAULTS,
		parseConfig: (raw) => ({ withinDays: oneOf(fieldsOf(raw).withinDays, [30, 60, 90], RADIO_DEFAULTS.withinDays) }),
	},
	nextUp: {
		title: 'Next up',
		description: 'A countdown to the next event you are going to, with tickets and directions.',
		sourceLabel: 'Your Going',
		available: always,
		defaultConfig: {},
		parseConfig: noSettings,
	},
	planUsage: {
		title: 'Your plan',
		description: 'How many tracks, art posts, zine posts and pages your plan has left.',
		sourceLabel: 'Your plan',
		available: () => SHOW_MEMBERSHIPS,
		defaultConfig: {},
		parseConfig: noSettings,
	},
};

export const isWidgetKey = (value: unknown): value is WidgetKey =>
	typeof value === 'string' && Object.hasOwn(WIDGETS, value);
