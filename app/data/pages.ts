import { prisma } from '@/prisma';
import { normalizeHandle } from '@/lib/handles';

// Plain reads for server components; not a 'use server' file, so none of this is an endpoint.

export const getPageByHandle = async (handle: string) =>
	prisma.pages.findUnique({
		where: { handle: normalizeHandle(decodeURIComponent(handle)) },
		include: { venues: { include: { cities: true, states: true } } },
	});

export type ManagedPage = { id: number; handle: string; name: string; type: string; avatar: string | null; role: string };

export const getPagesManagedBy = async (userdetailsid: number): Promise<ManagedPage[]> => {
	const rows = await prisma.pagemanagers.findMany({
		where: { userdetailsid },
		include: { pages: { select: { id: true, handle: true, name: true, type: true, avatar: true } } },
		orderBy: { pages: { name: 'asc' } },
	});
	return rows.map((row) => ({ ...row.pages, role: row.role }));
};

export const getPageFollowState = async (pageId: number, viewerId?: number): Promise<{ followers: number; isFollowing: boolean }> => {
	const [followers, own] = await Promise.all([
		prisma.pagefollows.count({ where: { pageid: pageId } }),
		viewerId ? prisma.pagefollows.findUnique({ where: { pageid_userdetailsid: { pageid: pageId, userdetailsid: viewerId } }, select: { id: true } }) : null,
	]);
	return { followers, isFollowing: Boolean(own) };
};

export type PageManager = { userdetailsid: number; role: string; handle: string | null; displayname: string | null; avatar: string | null; userdir: string | null };

// The owner first, then managers in the order they were added.
export const getPageManagers = async (pageId: number): Promise<PageManager[]> => {
	const rows = await prisma.pagemanagers.findMany({
		where: { pageid: pageId },
		include: { userdetails: { select: { handle: true, displayname: true, avatar: true, userdir: true } } },
		orderBy: { createdat: 'asc' },
	});
	return rows
		.map((row) => ({ userdetailsid: row.userdetailsid, role: row.role, ...row.userdetails }))
		.sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'));
};
