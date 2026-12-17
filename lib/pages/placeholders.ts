import { prisma } from '@/prisma';
import { generatePageHandle } from '@/app/data/handles';
import { claimAiUse, type UsageRules } from '@/lib/aiUsage';
import { LINEUP_PAGE_TYPES, type LineupInput } from './lineup';

// Trusted: acts for the member it is given, with NO session check. The guarded savePost
// calls it with the session member.

const PLACEHOLDER_LIMITS: UsageRules = { perUserLimit: 10, siteLimit: 300, windowHours: 24 };

export type ResolvedLineup = { ok: true; pageIds: number[] } | { ok: false; error: string };

// Turns a parsed lineup into page ids, in order. Existing pages must be acts (not venues or
// businesses); each new name becomes a placeholder page: unclaimed, no managers, a musician
// page until someone claims it.
export const resolveLineup = async (lineup: LineupInput[], memberId: number): Promise<ResolvedLineup> => {
	const existingIds = lineup.flatMap((entry) => ('pageId' in entry ? [entry.pageId] : []));
	const found = await prisma.pages.count({ where: { id: { in: existingIds }, type: { in: [...LINEUP_PAGE_TYPES] } } });
	if (found !== existingIds.length) return { ok: false, error: 'One of the acts in the lineup was not found.' };

	const pageIds: number[] = [];
	for (const entry of lineup) {
		if ('pageId' in entry) {
			pageIds.push(entry.pageId);
			continue;
		}
		// Saving the same edit twice must not make a second placeholder for the same act.
		const own = await prisma.pages.findFirst({
			where: { claimed: false, createdbyuserdetailsid: memberId, name: { equals: entry.name, mode: 'insensitive' } },
			select: { id: true },
		});
		if (own) {
			pageIds.push(own.id);
			continue;
		}

		const claim = await claimAiUse('page-placeholder', memberId, PLACEHOLDER_LIMITS);
		if (!claim.ok) return { ok: false, error: 'You have added the most new acts allowed for today. Pick existing pages or try again tomorrow.' };

		const page = await prisma.pages.create({
			data: { handle: await generatePageHandle(entry.name), name: entry.name, type: 'musician', claimed: false, createdbyuserdetailsid: memberId },
			select: { id: true },
		});
		pageIds.push(page.id);
	}
	// A name can resolve to a page that is also in the lineup by id; each page plays once.
	return { ok: true, pageIds: [...new Set(pageIds)] };
};
