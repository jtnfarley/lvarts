import type { DashboardLayout } from '@/lib/models/dashboard';

// What every member sees until they save their own layout. Matches the home page before widgets.
export const DEFAULT_LAYOUT: DashboardLayout = {
	left: [{ key: 'profile', config: {} }],
	right: [
		{ key: 'weather', config: {} },
		{ key: 'upcomingEvents', config: {} },
		{ key: 'whoToFollow', config: {} },
	],
};
