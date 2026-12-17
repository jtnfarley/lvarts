import { prisma } from '@/prisma';
import { hasPageRole } from '@/lib/pages/pageRoles';

// Not a 'use server' file on purpose: it answers a security question for server code.
// Every page action passes the session user's id.
export const canManagePage = async (userdetailsid: number, pageId: number, needOwner = false): Promise<boolean> => {
	const row = await prisma.pagemanagers.findUnique({
		where: { pageid_userdetailsid: { pageid: pageId, userdetailsid } },
		select: { role: true },
	});
	return hasPageRole(row?.role, needOwner);
};
