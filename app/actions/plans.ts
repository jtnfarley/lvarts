'use server'

import { isLoggedIn } from '@/app/data/currentUser';
import { canManagePage } from '@/lib/auth/canManagePage';
import type { QuotaCheck } from '@/lib/models/plans';
import { allowedPostPageId } from '@/lib/pages/postAsPage';
import { peekQuota } from '@/lib/plans/quota';

// A public endpoint: the member comes from the session, and a page id counts only if they
// manage the page (as in savePost). Reads only.

export type PostQuotas = { audio: QuotaCheck; art: QuotaCheck; zine: QuotaCheck };

export const getMyPostQuotas = async (pageId: unknown): Promise<PostQuotas | null> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return null;
	const page = await allowedPostPageId(pageId, undefined, (id) => canManagePage(userdetailsid, id));
	const [audio, art, zine] = await Promise.all([
		peekQuota(userdetailsid, 'audio', { pageId: page }),
		peekQuota(userdetailsid, 'art', { pageId: page }),
		peekQuota(userdetailsid, 'zine', { pageId: page }),
	]);
	return { audio, art, zine };
};
