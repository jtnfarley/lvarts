import type User from '@/lib/models/user';
import type { LoadedWidget, PlacedWidget } from '@/lib/models/dashboard';
import { loadSafely, type WidgetResult } from './loadSafely';
import { loadProfile } from './widgets/profile/load';
import { loadWeather } from './widgets/weather/load';
import { loadUpcomingEvents } from './widgets/upcomingEvents/load';
import { loadWhoToFollow } from './widgets/whoToFollow/load';
import { loadYourPages } from './widgets/yourPages/load';
import { loadMyCalendar } from './widgets/myCalendar/load';
import { loadLikedArt } from './widgets/likedArt/load';
import { loadHeadsUp } from './widgets/headsUp/load';
import { loadRadioToLive } from './widgets/radioToLive/load';
import { loadNextUp } from './widgets/nextUp/load';
import { loadPlanUsage } from './widgets/planUsage/load';

// Server only: every widget's load, keyed by widget. The viewer is the session user and the
// config has already been through parseConfig.
const loadData = async (widget: PlacedWidget, viewer: User, viewerId: number): Promise<LoadedWidget> => {
	switch (widget.key) {
		case 'profile':
			return { ...widget, data: await loadProfile(viewer) };
		case 'weather':
			return { ...widget, data: await loadWeather() };
		case 'upcomingEvents':
			return { ...widget, data: await loadUpcomingEvents(viewerId, widget.config) };
		case 'whoToFollow':
			return { ...widget, data: await loadWhoToFollow(viewerId, widget.config) };
		case 'yourPages':
			return { ...widget, data: await loadYourPages(viewerId) };
		case 'myCalendar':
			return { ...widget, data: await loadMyCalendar(viewerId, widget.config) };
		case 'likedArt':
			return { ...widget, data: await loadLikedArt(viewerId, widget.config) };
		case 'headsUp':
			return { ...widget, data: await loadHeadsUp(viewerId, widget.config) };
		case 'radioToLive':
			return { ...widget, data: await loadRadioToLive(viewerId, widget.config) };
		case 'nextUp':
			return { ...widget, data: await loadNextUp(viewerId) };
		case 'planUsage':
			return { ...widget, data: await loadPlanUsage(viewerId) };
	}
};

export const loadWidget = (widget: PlacedWidget, viewer: User): Promise<WidgetResult<LoadedWidget>> =>
	loadSafely(widget.key, async () => {
		const viewerId = viewer.userdetails?.id;
		if (!viewerId) throw new Error('Widgets need a member with a profile');
		return loadData(widget, viewer, viewerId);
	});
