'use server'

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { prisma } from '@/prisma';
import { isLoggedIn } from '@/app/data/currentUser';
import { isAdmin } from '@/lib/auth/isAdmin';
import { sendPlanNotice } from '@/lib/plans/billingMail';
import { endComp, grantComp, parseCompGrant } from '@/lib/plans/comp';

// Every action checks the session is an admin; the comp helpers do no authorization themselves.

const requireAdmin = async (): Promise<number | null> => {
	if (!(await isAdmin())) notFound();
	return (await isLoggedIn())?.userdetails?.id ?? null;
};

const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

export async function grantCompAction(targetId: number, formData: FormData): Promise<void> {
	const adminId = await requireAdmin();
	if (!isId(targetId)) throw new Error('Unknown member');
	const parsed = parseCompGrant({ plan: formData.get('plan'), until: formData.get('until'), reason: formData.get('reason') }, new Date());
	if (!parsed.ok) throw new Error(parsed.error);
	const result = await grantComp(targetId, parsed.grant, adminId);
	if (!result.ok) throw new Error(result.error);
	revalidatePath('/admin/plans');
}

export async function endCompAction(targetId: number): Promise<void> {
	const adminId = await requireAdmin();
	if (!isId(targetId)) throw new Error('Unknown member');
	const result = await endComp(targetId, adminId);
	if (!result.ok) throw new Error(result.error);
	revalidatePath('/admin/plans');
}

// Grants the requested plan as a hardship comp until the chosen day, then closes the request.
export async function approveHardship(requestId: number, formData: FormData): Promise<void> {
	const adminId = await requireAdmin();
	if (!isId(requestId)) throw new Error('Unknown request');
	const request = await prisma.hardshiprequests.findUnique({ where: { id: requestId } });
	if (request?.status !== 'open') throw new Error('That request is no longer open');

	const parsed = parseCompGrant({ plan: request.plan, until: formData.get('until'), reason: 'hardship' }, new Date());
	if (!parsed.ok) throw new Error(parsed.error);
	const result = await grantComp(request.userdetailsid, parsed.grant, adminId);
	if (!result.ok) throw new Error(result.error);

	await prisma.hardshiprequests.update({ where: { id: requestId }, data: { status: 'approved', resolvedat: new Date() } });
	await sendPlanNotice(request.userdetailsid, 'hardship_approved', parsed.grant.plan, parsed.grant.compuntil);
	revalidatePath('/admin/plans');
}

export async function rejectHardship(requestId: number): Promise<void> {
	const adminId = await requireAdmin();
	if (!isId(requestId)) throw new Error('Unknown request');
	const request = await prisma.hardshiprequests.findUnique({ where: { id: requestId } });
	if (request?.status !== 'open') throw new Error('That request is no longer open');

	await prisma.$transaction([
		prisma.hardshiprequests.update({ where: { id: requestId }, data: { status: 'rejected', resolvedat: new Date() } }),
		prisma.planauditlog.create({ data: { adminuserdetailsid: adminId, targetuserdetailsid: request.userdetailsid, action: 'hardship_rejected', detail: { plan: request.plan } } }),
	]);
	await sendPlanNotice(request.userdetailsid, 'hardship_rejected', request.plan, null);
	revalidatePath('/admin/plans');
}
