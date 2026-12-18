import type User from '@/lib/models/user';

// A member without a display name and handle is sent to /profile before using the app.
export const hasCompleteProfile = (user: User): boolean =>
	Boolean(user.userdetails?.displayname && user.userdetails.handle);
