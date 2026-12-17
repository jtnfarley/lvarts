// Which page a post is saved as. The browser's choice is kept only if the member manages that
// page, or if it is the page the edited post already had; anything else posts as the member
// (like a foreign eventid, it is ignored rather than refused).
export const allowedPostPageId = async (
	requested: unknown,
	currentPageId: number | null | undefined,
	canManage: (pageId: number) => Promise<boolean>,
): Promise<number | null> => {
	if (typeof requested !== 'number' || !Number.isInteger(requested) || requested <= 0) return null;
	if (requested === currentPageId || (await canManage(requested))) return requested;
	return currentPageId ?? null;
};
