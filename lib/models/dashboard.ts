import type SidebarProfile from './sidebarProfile';
import type UserDetails from './userDetails';
import type { CurrentWeather } from '@/app/data/weather';
import type { ManagedPage } from '@/app/data/pages';
import type { Genre } from '@/constants/genres';
import type { RsvpStatus } from '@/lib/events/rsvp';
import type { EventChangeField } from '@/lib/events/eventChanges';
import type { Medium } from '@/constants/mediums';
import type { PlanKey, PlanUsage } from './plans';
import type { CreditBalance } from '@/lib/credits/ledger';

export type WidgetKey = 'profile' | 'weather' | 'upcomingEvents' | 'whoToFollow' | 'yourPages'
	| 'myCalendar' | 'likedArt' | 'headsUp' | 'radioToLive' | 'nextUp' | 'planUsage';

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

export type MyCalendarConfig = { include: 'going' | 'both'; count: number };
export type LikedArtConfig = { medium: Medium | 'all'; count: 6 | 9 };
// ISO time of the last "Dismiss all"; changes made before it are hidden.
export type HeadsUpConfig = { dismissedBefore: string | null };
export type RadioToLiveConfig = { withinDays: 30 | 60 | 90 };

export type WidgetConfigs = {
	profile: ProfileConfig;
	weather: EmptyConfig;
	upcomingEvents: UpcomingEventsConfig;
	whoToFollow: WhoToFollowConfig;
	yourPages: EmptyConfig;
	myCalendar: MyCalendarConfig;
	likedArt: LikedArtConfig;
	headsUp: HeadsUpConfig;
	radioToLive: RadioToLiveConfig;
	nextUp: EmptyConfig;
	planUsage: EmptyConfig;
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

export type CalendarItem = { postId: number; eventName: string | null; eventDate: Date; venueName: string | null; status: RsvpStatus };
export type MyCalendarData = { events: CalendarItem[]; hasSyncLink: boolean };

// The page the post was made as, or else its author.
export type ArtCredit = { kind: 'page' | 'member'; name: string; handle: string };
export type LikedArtItem = { postId: number; imageUrl: string; credit: ArtCredit };

export type HeadsUpItem = {
	id: number;
	postId: number;
	eventName: string | null;
	field: EventChangeField;
	oldvalue: string | null;
	newvalue: string | null;
	createdat: Date;
};

export type RadioToLiveItem = {
	postId: number;
	pageName: string;
	pageHandle: string;
	eventDate: Date;
	venueName: string | null;
	heartedTracks: number;
};

export type NextUpEvent = UpcomingEventItem & { ticketurl: string | null; address: string | null };
// serverNow lets the countdown correct for a wrong clock on the member's device.
export type NextUpData = { event: NextUpEvent | null; serverNow: Date };

// The viewer's own plan and counts.
export type PlanUsageData = { planKey: PlanKey; planName: string; usage: PlanUsage[]; credits: CreditBalance };

export type WidgetData = {
	profile: SidebarProfile | null;
	weather: CurrentWeather | null;
	upcomingEvents: UpcomingEventsData;
	whoToFollow: WhoToFollowData;
	yourPages: ManagedPage[];
	myCalendar: MyCalendarData;
	likedArt: LikedArtItem[];
	headsUp: HeadsUpItem[];
	radioToLive: RadioToLiveItem[];
	nextUp: NextUpData;
	planUsage: PlanUsageData;
};

// One placed widget. Indexing by key keeps each key paired with its own config type.
export type PlacedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K] } }[WidgetKey];

export type LoadedWidget = { [K in WidgetKey]: { key: K; config: WidgetConfigs[K]; data: WidgetData[K] } }[WidgetKey];

export type DashboardLayout = Record<DashboardArea, PlacedWidget[]>;
