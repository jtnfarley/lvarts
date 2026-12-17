import { after } from 'next/server';
import { prisma } from '@/prisma';
import { deleteUserDirectory } from '@/lib/bunny';
import { pageFolder } from '@/lib/userdir';

// Trusted: deletes a page with NO authorization. Callers check first (the owner in
// app/actions/pages.ts, an admin in /admin/reports). Posts made as the page stay, as the
// members' own posts; managers, follows and reports go with it. The image folder is removed
// after the response, and a leftover folder is harmless.
export const deletePageAndFolder = async (pageId: number): Promise<void> => {
	await prisma.pages.delete({ where: { id: pageId } });
	after(async () => {
		try {
			await deleteUserDirectory(pageFolder(pageId));
		} catch (error) {
			console.error(`Could not delete the folder of page ${pageId}`, error);
		}
	});
};
