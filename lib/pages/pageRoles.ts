export type PageRole = 'owner' | 'manager';

export const MAX_PAGE_MANAGERS = 10;

// Owners can do everything; managers can edit the page (and later post as it) but cannot
// delete it, transfer it or change who manages it. Anyone else, including an unknown role, can do nothing.
export const hasPageRole = (role: string | null | undefined, needOwner: boolean): boolean => {
	if (role === 'owner') return true;
	return role === 'manager' && !needOwner;
};
