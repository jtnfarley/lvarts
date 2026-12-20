import { prisma } from '@/prisma';
import { getEffectivePlan, getUsage } from '@/app/data/plans';
import { planStats } from '@/lib/plans/adminStats';

// A plain module (not 'use server') used only by the admin page, which the admin layout gates.

export const getPlanStats = async () => {
	const [rows, memberCount] = await Promise.all([
		prisma.subscriptions.findMany({ select: { plan: true, status: true, interval: true, graceuntil: true, compuntil: true } }),
		prisma.userdetails.count(),
	]);
	return planStats(rows, memberCount, new Date());
};

// Members whose handle, name or email contains the search.
export const findMembers = async (search: string) => {
	const term = search.trim();
	if (!term) return [];
	return prisma.userdetails.findMany({
		where: {
			OR: [
				{ handle: { contains: term, mode: 'insensitive' } },
				{ displayname: { contains: term, mode: 'insensitive' } },
				{ User: { email: { contains: term, mode: 'insensitive' } } },
			],
		},
		select: { id: true, handle: true, displayname: true, foundingmember: true, User: { select: { email: true } } },
		orderBy: { id: 'asc' },
		take: 10,
	});
};

export const getMemberPlanDetail = async (userdetailsid: number) => {
	const [membership, usage, overrides, audit] = await Promise.all([
		getEffectivePlan(userdetailsid),
		getUsage(userdetailsid),
		prisma.planlimitoverrides.findUnique({ where: { userdetailsid } }),
		prisma.planauditlog.findMany({
			where: { targetuserdetailsid: userdetailsid },
			orderBy: { createdat: 'desc' },
			take: 10,
			include: { admin: { select: { handle: true } } },
		}),
	]);
	return { membership, usage, overrides, audit };
};

export const getOpenHardshipRequests = async () =>
	prisma.hardshiprequests.findMany({
		where: { status: 'open' },
		orderBy: { createdat: 'asc' },
		include: { userdetails: { select: { id: true, handle: true, displayname: true } } },
	});
