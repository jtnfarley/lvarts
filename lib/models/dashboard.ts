import type SidebarProfile from './sidebarProfile';
import type UserDetails from './userDetails';
import type { CurrentWeather } from '@/app/data/weather';
import type { ManagedPage } from '@/app/data/pages';
import type { Genre } from '@/constants/genres';
import type { RsvpStatus } from '@/lib/events/rsvp';

export type WidgetKey = 'profile' | 'weather' | 'upcomingEvents' | 'whoToFollow' | 'yourPages';

export type DashboardArea = 'left' | 'right';

export type EmptyConfig = Record<string, never>;

export type ProfileConfig = { showBio: boolean; showPostCount: boolean; showLinks: boolean };

export type EventSource = 'all' | 'mine' | 'followedPages';
export type EventsView = 'list' | 'month';
export type UpcomingEventsConfig = {
	source: EventSource;
	free: boolean;
	under20: boolean;
	allAges: boolean;
	genres: Genre[];
	view: EventsView;
	count: number;
};

export type SuggestKind = 'people' | 'pages' | 'both';
export type WhoToFollowConfig = { suggest: SuggestKind; count: number };

export type WidgetConfigs = {
	profile: ProfileConfig;
	weather: EmptyConfig;
	upcomingEvents: UpcomingEventsConfig;
	whoToFollow: WhoToFollowConfig;
	yourPages: EmptyConfig;
};

export type UpcomingEventItem = {
	id: number; // the event's post
	eventname: string | null;
	eventdate: Date | null;
	venuename: string | null;
	pricetype: string | null;
	pricemin: number | null;
	pricemax: number | null;
	soldout: boolean;
	agepolicy: string | null;
	rsvp: RsvpStatus | null; // the viewer's own mark
};

// month is the Eastern calendar month shown in the month view; null in the list view.
export type UpcomingEventsData = { events: UpcomingEventItem[]; month: { year: number; month: number } | null };

export type SuggestedPage = {
	id: number;
	handle: string;
	name: string;
	type: string;
	avatar: string | null;
	genres: string[];
	mediums: string[];
};

export type WhoToFollowData = { people: UserDetails[]; pages: SuggestedPage[] };

export type WidgetData = {
	profile: SidebarProfile | null;
	weather: CurrentWeather | null;
	upcomingEvents: UpcomingEventsData;
	whoToFollow: WhoToFollowData;
	yourPages: ManagedPage[];
};

// One placed widget. Indexing by key keeps each key paired with its own config type.
export type PlacedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K] } }[WidgetKey];

export type LoadedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K]; data: WidgetData[K] } }[WidgetKey];

export type DashboardLayout = Record<DashboardArea, PlacedWidget[]>;
