import type SidebarProfile from './sidebarProfile';
import type UserDetails from './userDetails';
import type { CurrentWeather } from '@/app/data/weather';

export type WidgetKey = 'profile' | 'weather' | 'upcomingEvents' | 'whoToFollow';

export type DashboardArea = 'left' | 'right';

// No widget has settings yet; each gets its own config type when it does.
export type EmptyConfig = Record<string, never>;

export type WidgetConfigs = {
	profile: EmptyConfig;
	weather: EmptyConfig;
	upcomingEvents: EmptyConfig;
	whoToFollow: EmptyConfig;
};

export type UpcomingEventItem = {
	id: number;
	eventname: string | null;
	eventdate: Date | null;
	venuename: string | null;
};

export type WidgetData = {
	profile: SidebarProfile | null;
	weather: CurrentWeather | null;
	upcomingEvents: UpcomingEventItem[];
	whoToFollow: UserDetails[];
};

// One placed widget. Indexing by key keeps each key paired with its own config type.
export type PlacedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K] } }[WidgetKey];

export type LoadedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K]; data: WidgetData[K] } }[WidgetKey];

export type DashboardLayout = Record<DashboardArea, PlacedWidget[]>;
