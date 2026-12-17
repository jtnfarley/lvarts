import { isSafeUserdir, pageIdFromFolder } from '@/lib/userdir';

// Which upload folder a user may write to: their own, or (admins only) any. A user with no
// folder yet may start one, because profile setup uploads the avatar before the profile
// is first saved, but only if nobody else already owns that name. Page folders ("page-<id>")
// are never a user's folder; canUploadToUserdir checks them against the page's managers.
export const canUseUserdir = (params: {
	userdir: string;
	ownUserdir: string | null | undefined;
	isAdmin: boolean;
	ownedByAnotherUser: boolean;
}): boolean => {
	const { userdir, ownUserdir, isAdmin, ownedByAnotherUser } = params;
	if (!isSafeUserdir(userdir) || pageIdFromFolder(userdir) !== undefined) return false;
	if (isAdmin) return true;
	if (ownUserdir) return userdir === ownUserdir;
	return !ownedByAnotherUser;
};
