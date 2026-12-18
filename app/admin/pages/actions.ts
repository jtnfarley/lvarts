'use server'

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { isAdmin } from '@/lib/auth/isAdmin';
import { approvePageClaim } from '@/lib/pages/claims';
import { checkQuota } from '@/lib/plans/quota';
import { quotaMessage } from '@/lib/plans/quotaMessage';

const requireAdmin = async () => {
	if (!(await isAdmin())) notFound();
};

const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

export async function approveClaim(claimId: number, formData: FormData): Promise<void> {
	await requireAdmin();
	if (!isId(claimId)) throw new Error('Unknown claim');

	// The page will count against the claimer's plan.
	const claim = await prisma.pageclaims.findUnique({ where: { id: claimId }, select: { userdetailsid: true } });
	if (!claim) throw new Error('Unknown claim');
	const quota = await checkQuota(claim.userdetailsid, 'page');
	if (!quota.allowed) throw new Error(`Can't approve: the member is at their page limit. ${quotaMessage({ ...quota, limit: quota.limit ?? quota.used })}`);

	await approvePageClaim(claimId, formData.get('verified') === 'on');
	revalidatePath('/admin/pages');
}

export async function rejectClaim(claimId: number): Promise<void> {
	await requireAdmin();
	if (!isId(claimId)) throw new Error('Unknown claim');
	await prisma.pageclaims.updateMany({ where: { id: claimId, status: 'open' }, data: { status: 'rejected', resolvedat: new Date() } });
	revalidatePath('/admin/pages');
}

export async function setPageVerified(pageId: number, verified: boolean): Promise<void> {
	await requireAdmin();
	if (!isId(pageId) || typeof verified !== 'boolean') throw new Error('Unknown page');
	await prisma.pages.update({ where: { id: pageId }, data: { verified, updatedat: new Date() } });
	revalidatePath('/admin/pages');
}

// Links a venue page to the venue record events use; null unlinks. One page per venue.
export async function linkPageVenue(pageId: number, venueId: number | null): Promise<void> {
	await requireAdmin();
	if (!isId(pageId) || (venueId !== null && !isId(venueId))) throw new Error('Unknown page or venue');

	const page = await prisma.pages.findUnique({ where: { id: pageId }, select: { type: true } });
	if (page?.type !== 'venue') throw new Error('Only venue pages can be linked to a venue');
	if (venueId !== null && !(await prisma.venues.findUnique({ where: { id: venueId }, select: { id: true } }))) {
		throw new Error(`Venue ${venueId} was not found`);
	}

	try {
		await prisma.pages.update({ where: { id: pageId }, data: { venueid: venueId, updatedat: new Date() } });
	} catch (error) {
		if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
			throw new Error('That venue is already linked to another page', { cause: error });
		}
		throw error;
	}
	revalidatePath('/admin/pages');
}

// The venue id typed into the form.
export async function linkPageVenueById(pageId: number, formData: FormData): Promise<void> {
	const venueId = Number(formData.get('venueid'));
	if (!isId(venueId)) throw new Error('Enter a venue id');
	await linkPageVenue(pageId, venueId);
}
