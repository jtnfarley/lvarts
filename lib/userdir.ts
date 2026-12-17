// userdirs are random alphanumerics (or a short fixed name for the bot accounts). Anything
// else, such as a slash or "..", could escape the folder, so it is never allowed.
const SAFE_USERDIR = /^[A-Za-z0-9_-]+$/;

export const isSafeUserdir = (userdir: string): boolean => SAFE_USERDIR.test(userdir);

// A page's images live in its own folder, which every manager of the page may write to.
export const pageFolder = (pageId: number): string => `page-${pageId}`;

export const pageIdFromFolder = (folder: string): number | undefined => {
	const match = /^page-(\d+)$/.exec(folder);
	return match ? Number(match[1]) : undefined;
};
