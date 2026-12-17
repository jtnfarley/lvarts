import { prisma } from '@/prisma';

// Trusted: approves a page claim with NO authorization. Only the admin action in
// app/admin/pages/actions.ts calls it, after checking the session is an admin.
// The member becomes the page's owner; other open claims on the page are turned down.
export const approvePageClaim = async (claimId: number, verified: boolean): Promise<void> => {
	await prisma.$transaction(async (tx) => {
		const claim = await tx.pageclaims.findUnique({ where: { id: claimId }, include: { pages: { select: { claimed: true } } } });
		if (!claim || claim.status !== 'open') throw new Error('That claim is no longer open');
		if (claim.pages.claimed) throw new Error('That page already has an owner');

		const now = new Date();
		await tx.pages.update({ where: { id: claim.pageid }, data: { claimed: true, ...(verified && { verified: true }), updatedat: now } });
		await tx.pagemanagers.create({ data: { pageid: claim.pageid, userdetailsid: claim.userdetailsid, role: 'owner' } });
		await tx.pageclaims.update({ where: { id: claimId }, data: { status: 'approved', resolvedat: now } });
		await tx.pageclaims.updateMany({ where: { pageid: claim.pageid, status: 'open' }, data: { status: 'rejected', resolvedat: now } });
	});
};
