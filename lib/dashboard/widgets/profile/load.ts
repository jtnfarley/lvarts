import { getSidebarProfile } from '@/app/data/userProfiles';
import type User from '@/lib/models/user';
import type { WidgetData } from '@/lib/models/dashboard';

export const loadProfile = async (viewer: User): Promise<WidgetData['profile']> => {
	const handle = viewer.userdetails?.handle;
	return handle ? getSidebarProfile(handle) : null;
};
