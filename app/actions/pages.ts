'use server'

import { after } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { isLoggedIn } from '@/app/data/currentUser';
import { generatePageHandle } from '@/app/data/handles';
import { getPagesManagedBy } from '@/app/data/pages';
import { claimAiUse, releaseAiUse, type UsageRules } from '@/lib/aiUsage';
import { canManagePage } from '@/lib/auth/canManagePage';
import { hasBlockBetween } from '@/lib/blocks';
import { deleteUserFile, isSafeFilename } from '@/lib/bunny';
import { deletePageAndFolder } from '@/lib/pages/deletePage';
import { normalizeHandle } from '@/lib/handles';
import { parsePageFields } from '@/lib/pages/pageFields';
import { MAX_PAGE_MANAGERS } from '@/lib/pages/pageRoles';
import { isPageType } from '@/lib/pages/pageTypes';
import { pageFolder } from '@/lib/userdir';
import { sendAdminAlert } from '@/lib/mail';

// Every export here is a public endpoint: the acting member comes from the session, and
// each action checks their role on the page itself (canManagePage).

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const PAGE_CREATE_LIMITS: UsageRules = { perUserLimit: 3, siteLimit: 200, windowHours: 24 };

const sessionUserdetailsId = async (): Promise<number | undefined> => (await isLoggedIn())?.userdetails?.id;

const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

// Removes a replaced image after the response; a leftover file is harmless.
const deleteOldImage = (pageId: number, previous: string | null, next: string | null | undefined) => {
	if (next === undefined || !previous || previous === next) return;
	after(async () => {
		try {
			await deleteUserFile(pageFolder(pageId), previous);
		} catch (error) {
			console.error(`Could not delete old image ${previous} of page ${pageId}`, error);
		}
	});
};

export const createPage = async (input: unknown): Promise<Result<{ handle: string }>> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };

	const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
	if (!isPageType(raw.type)) return { ok: false, error: 'Choose what kind of page this is.' };

	// Images are added after creation, once the page has its own folder.
	const parsed = parsePageFields({ ...raw, avatar: undefined, banner: undefined }, raw.type);
	if (!parsed.ok) return parsed;

	const claim = await claimAiUse('page-create', userdetailsid, PAGE_CREATE_LIMITS);
	if (!claim.ok) return { ok: false, error: 'You have created the most pages allowed for today. Please try again tomorrow.' };

	// Two pages created with the same name at the same moment can pick the same handle;
	// the unique index refuses the second.
	const handle = await generatePageHandle(parsed.fields.name);
	try {
		await prisma.pages.create({
			data: {
				...parsed.fields,
				handle,
				type: raw.type,
				createdbyuserdetailsid: userdetailsid,
				pagemanagers: { create: { userdetailsid, role: 'owner' } },
			},
		});
	} catch (error) {
		await releaseAiUse(claim.id);
		if (isUniqueViolation(error)) return { ok: false, error: 'Someone just took that name’s handle. Please try again.' };
		throw error;
	}
	return { ok: true, handle };
};

// The handle stays as created, so links to the page keep working after a rename.
export const updatePage = async (pageId: unknown, input: unknown): Promise<Result<{ handle: string }>> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !(await canManagePage(userdetailsid, pageId))) {
		return { ok: false, error: 'You can only edit pages you manage.' };
	}

	const page = await prisma.pages.findUnique({ where: { id: pageId }, select: { type: true } });
	if (!page || !isPageType(page.type)) return { ok: false, error: 'That page was not found.' };

	const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
	const parsed = parsePageFields({ ...raw, avatar: undefined, banner: undefined }, page.type);
	if (!parsed.ok) return parsed;

	const updated = await prisma.pages.update({ where: { id: pageId }, data: { ...parsed.fields, updatedat: new Date() }, select: { handle: true } });
	return { ok: true, handle: updated.handle };
};

// The file is already in the page's folder (uploaded with a token for that folder); null removes the image.
export const setPageImage = async (pageId: unknown, kind: unknown, filename: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !(await canManagePage(userdetailsid, pageId))) {
		return { ok: false, error: 'You can only edit pages you manage.' };
	}
	if (kind !== 'avatar' && kind !== 'banner') return { ok: false, error: 'Unknown image.' };
	if (filename !== null && (typeof filename !== 'string' || filename.length > 255 || !isSafeFilename(filename))) {
		return { ok: false, error: 'Invalid file name.' };
	}

	const previous = await prisma.pages.findUnique({ where: { id: pageId }, select: { avatar: true, banner: true } });
	if (!previous) return { ok: false, error: 'That page was not found.' };

	await prisma.pages.update({ where: { id: pageId }, data: { [kind]: filename, updatedat: new Date() } });
	deleteOldImage(pageId, previous[kind], filename);
	return { ok: true };
};

export const deletePage = async (pageId: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !(await canManagePage(userdetailsid, pageId, true))) {
		return { ok: false, error: 'Only the page owner can delete it.' };
	}

	await deletePageAndFolder(pageId);
	return { ok: true };
};

export const addPageManager = async (pageId: unknown, handle: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !(await canManagePage(userdetailsid, pageId, true))) {
		return { ok: false, error: 'Only the page owner can add managers.' };
	}

	const member = typeof handle === 'string' && handle.trim()
		? await prisma.userdetails.findFirst({ where: { handle: normalizeHandle(handle) }, select: { id: true, suspended: true } })
		: null;
	if (!member || member.suspended) return { ok: false, error: 'No member has that handle.' };
	if (await hasBlockBetween(userdetailsid, member.id)) return { ok: false, error: 'You can’t add that member.' };

	if ((await prisma.pagemanagers.count({ where: { pageid: pageId } })) >= MAX_PAGE_MANAGERS) {
		return { ok: false, error: `A page can have at most ${MAX_PAGE_MANAGERS} managers.` };
	}

	try {
		await prisma.pagemanagers.create({ data: { pageid: pageId, userdetailsid: member.id, role: 'manager' } });
	} catch (error) {
		if (isUniqueViolation(error)) return { ok: false, error: 'That member already manages this page.' };
		throw error;
	}
	return { ok: true };
};

// The owner can remove any manager, and a manager can remove themselves. The owner can't be
// removed: they transfer ownership or delete the page instead.
export const removePageManager = async (pageId: unknown, managerId: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !isId(managerId)) return { ok: false, error: 'You can’t do that.' };

	const isSelf = managerId === userdetailsid;
	if (!isSelf && !(await canManagePage(userdetailsid, pageId, true))) return { ok: false, error: 'Only the page owner can remove managers.' };

	const removed = await prisma.pagemanagers.deleteMany({ where: { pageid: pageId, userdetailsid: managerId, role: 'manager' } });
	if (!removed.count) return { ok: false, error: 'That member is not a manager of this page.' };
	return { ok: true };
};

// Any signed-in member can follow any page. A page is not a person, so blocks don't apply.
export const setPageFollow = async (pageId: unknown, follow: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };
	if (!isId(pageId) || typeof follow !== 'boolean') return { ok: false, error: 'You can’t do that.' };

	if (!follow) {
		await prisma.pagefollows.deleteMany({ where: { pageid: pageId, userdetailsid } });
		return { ok: true };
	}
	if (!(await prisma.pages.findUnique({ where: { id: pageId }, select: { id: true } }))) {
		return { ok: false, error: 'That page was not found.' };
	}
	await prisma.pagefollows.createMany({ data: [{ pageid: pageId, userdetailsid }], skipDuplicates: true });
	return { ok: true };
};

const PAGE_CLAIM_LIMITS: UsageRules = { perUserLimit: 5, siteLimit: 100, windowHours: 24 };

// Asks to take over a placeholder page. An admin approves on /admin/pages; nothing is automatic.
export const requestPageClaim = async (pageId: unknown, message: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };
	if (!isId(pageId)) return { ok: false, error: 'That page was not found.' };
	const note = typeof message === 'string' ? message.trim().slice(0, 1000) : '';

	const page = await prisma.pages.findUnique({ where: { id: pageId }, select: { claimed: true, handle: true } });
	if (!page) return { ok: false, error: 'That page was not found.' };
	if (page.claimed) return { ok: false, error: 'This page already has an owner.' };

	const claim = await claimAiUse('page-claim', userdetailsid, PAGE_CLAIM_LIMITS);
	if (!claim.ok) return { ok: false, error: 'You have sent the most claims allowed for today. Please try again tomorrow.' };

	try {
		await prisma.pageclaims.create({ data: { pageid: pageId, userdetailsid, message: note || null } });
	} catch (error) {
		await releaseAiUse(claim.id);
		if (isUniqueViolation(error)) return { ok: false, error: 'You have already asked to claim this page.' };
		throw error;
	}

	const siteUrl = process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';
	after(async () => {
		try {
			await sendAdminAlert('New page claim', [`Page: ${siteUrl}/p/${page.handle}`, `Member id: ${userdetailsid}`, `Message: ${note || '(none)'}`, '', `Review: ${siteUrl}/admin/pages`].join('\n'));
		} catch (error) {
			console.error('Page claim alert email failed', error);
		}
	});
	return { ok: true };
};

// The pages the signed-in member can post as, for the post form's "Post as" picker.
export const getMyPostingPages = async (): Promise<{ id: number; name: string }[]> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid) return [];
	const pages = await getPagesManagedBy(userdetailsid);
	return pages.map((page) => ({ id: page.id, name: page.name }));
};

// The new owner must already be a manager; the old owner stays on as a manager.
export const transferPageOwnership = async (pageId: unknown, managerId: unknown): Promise<Result> => {
	const userdetailsid = await sessionUserdetailsId();
	if (!userdetailsid || !isId(pageId) || !isId(managerId) || !(await canManagePage(userdetailsid, pageId, true))) {
		return { ok: false, error: 'Only the page owner can transfer it.' };
	}

	const moved = await prisma.$transaction(async (tx) => {
		const promoted = await tx.pagemanagers.updateMany({ where: { pageid: pageId, userdetailsid: managerId, role: 'manager' }, data: { role: 'owner' } });
		if (!promoted.count) return false;
		await tx.pagemanagers.update({ where: { pageid_userdetailsid: { pageid: pageId, userdetailsid } }, data: { role: 'manager' } });
		return true;
	});
	return moved ? { ok: true } : { ok: false, error: 'Ownership can only go to a current manager.' };
};
