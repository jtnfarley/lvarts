import { z } from 'zod';

// Browser-safe rules for an event's lineup.

export const MAX_LINEUP = 10;

// The kinds of page that can play or show at an event.
export const LINEUP_PAGE_TYPES = ['musician', 'visual_artist'] as const;

// Each act is an existing page, or a name for a new placeholder page.
export type LineupInput = { pageId: number } | { name: string };

export type LineupEntry = { id: number; handle: string; name: string; claimed: boolean };

const entrySchema = z.union([
	z.object({ pageId: z.number().int().positive() }),
	z.object({ name: z.string().trim().min(1, 'An act needs a name').max(100, 'An act’s name is too long') }),
]);

const lineupSchema = z.array(entrySchema).max(MAX_LINEUP, `A lineup can have at most ${MAX_LINEUP} acts`);

export type LineupResult = { ok: true; lineup: LineupInput[] } | { ok: false; error: string };

// Repeats of the same page or the same new name (ignoring case) are dropped, keeping the first.
export const parseLineup = (input: unknown): LineupResult => {
	const parsed = lineupSchema.safeParse(input ?? []);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

	const seen = new Set<string>();
	const lineup: LineupInput[] = [];
	for (const entry of parsed.data) {
		const key = 'pageId' in entry ? `page:${entry.pageId}` : `name:${entry.name.toLowerCase()}`;
		if (seen.has(key)) continue;
		seen.add(key);
		lineup.push(entry);
	}
	return { ok: true, lineup };
};
