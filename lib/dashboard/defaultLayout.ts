import type { DashboardLayout } from '@/lib/models/dashboard';
import { WIDGETS } from './widgets';

// What every member sees until they save their own layout. Matches the home page before widgets.
export const DEFAULT_LAYOUT: DashboardLayout = {
	left: [{ key: 'profile', config: WIDGETS.profile.defaultConfig }],
	right: [
		{ key: 'weather', config: WIDGETS.weather.defaultConfig },
		{ key: 'upcomingEvents', config: WIDGETS.upcomingEvents.defaultConfig },
		{ key: 'whoToFollow', config: WIDGETS.whoToFollow.defaultConfig },
	],
};
