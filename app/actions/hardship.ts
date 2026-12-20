'use server'

import { after } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { isLoggedIn } from '@/app/data/currentUser';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { claimAiUse, releaseAiUse, type UsageRules } from '@/lib/aiUsage';
import { sendAdminAlert } from '@/lib/mail';
import { isPaidPlanKey } from '@/lib/plans/stripePrices';

// A public endpoint: the member comes from the session. One open request per member is
// enforced by a partial unique index; an admin answers on /admin/plans.

type Result = { ok: true } | { ok: false; error: string };

const HARDSHIP_LIMITS: UsageRules = { perUserLimit: 3, siteLimit: 100, windowHours: 24 };

export const requestHardshipPlan = async (plan: unknown, message: unknown): Promise<Result> => {
	if (!SHOW_MEMBERSHIPS) return { ok: false, error: 'Membership plans are not available yet.' };
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return { ok: false, error: 'Please sign in first.' };
	if (!isPaidPlanKey(plan)) return { ok: false, error: 'Choose the plan you need.' };
	const note = typeof message === 'string' ? message.trim().slice(0, 1000) : '';

	const claim = await claimAiUse('hardship-request', userdetailsid, HARDSHIP_LIMITS);
	if (!claim.ok) return { ok: false, error: 'Please try again tomorrow.' };

	try {
		await prisma.hardshiprequests.create({ data: { userdetailsid, plan, message: note || null } });
	} catch (error) {
		await releaseAiUse(claim.id);
		if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
			return { ok: false, error: 'You already have a request waiting for review.' };
		}
		throw error;
	}

	const siteUrl = process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';
	after(async () => {
		try {
			await sendAdminAlert('New plan hardship request', [`Member id: ${userdetailsid}`, `Plan: ${plan}`, `Message: ${note || '(none)'}`, '', `Review: ${siteUrl}/admin/plans`].join('\n'));
		} catch (error) {
			console.error('Hardship request alert email failed', error);
		}
	});
	return { ok: true };
};
