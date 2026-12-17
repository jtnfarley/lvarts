import { prisma } from '@/prisma';

// A plain module (not 'use server') used only by the admin page, which the admin layout gates.

const memberSelect = { id: true, handle: true, displayname: true } as const;
const venueSelect = { id: true, venuename: true, address: true, cities: { select: { city: true } } } as const;

export const getOpenClaims = async () =>
	prisma.pageclaims.findMany({
		where: { status: 'open' },
		orderBy: { createdat: 'asc' },
		include: { pages: { select: { id: true, handle: true, name: true, type: true } }, userdetails: { select: memberSelect } },
	});

// The newest pages, or those whose name or handle contains the search.
export const getAdminPages = async (search: string) => {
	const term = search.trim();
	return prisma.pages.findMany({
		where: term ? { OR: [{ name: { contains: term, mode: 'insensitive' } }, { handle: { contains: term, mode: 'insensitive' } }] } : undefined,
		orderBy: { createdat: 'desc' },
		take: 30,
		include: { venues: { select: venueSelect }, _count: { select: { pagemanagers: true } } },
	});
};

export type AdminPage = Awaited<ReturnType<typeof getAdminPages>>[number];

// Venue records a venue page could be linked to: same name words, not linked to another page.
export const getVenueCandidates = async (pageName: string) =>
	prisma.venues.findMany({
		where: { venuename: { contains: pageName.trim().slice(0, 60), mode: 'insensitive' }, pages: null },
		take: 5,
		select: venueSelect,
	});

export type AdminVenue = Awaited<ReturnType<typeof getVenueCandidates>>[number];
