import type User from '@/lib/models/user';
import type { LoadedWidget, PlacedWidget } from '@/lib/models/dashboard';
import { loadSafely, type WidgetResult } from './loadSafely';
import { loadProfile } from './widgets/profile/load';
import { loadWeather } from './widgets/weather/load';
import { loadUpcomingEvents } from './widgets/upcomingEvents/load';
import { loadWhoToFollow } from './widgets/whoToFollow/load';

// Server only: every widget's load, keyed by widget. The config has already been through parseConfig.
const loadData = async (widget: PlacedWidget, viewer: User): Promise<LoadedWidget> => {
	switch (widget.key) {
		case 'profile':
			return { ...widget, data: await loadProfile(viewer) };
		case 'weather':
			return { ...widget, data: await loadWeather() };
		case 'upcomingEvents':
			return { ...widget, data: await loadUpcomingEvents() };
		case 'whoToFollow':
			return { ...widget, data: await loadWhoToFollow(viewer) };
	}
};

export const loadWidget = (widget: PlacedWidget, viewer: User): Promise<WidgetResult<LoadedWidget>> =>
	loadSafely(widget.key, () => loadData(widget, viewer));
