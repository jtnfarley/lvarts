import { z } from 'zod';
import { isGenre, type Genre } from '@/constants/genres';
import { isMedium, type Medium } from '@/constants/mediums';
import { isSafeFilename } from '@/lib/bunny';
import { MAX_PAGE_TAGS, PAGE_LINKS, type PageLinkKey, type PageLinks, type PageType } from './pageTypes';

const isWebUrl = (value: string): boolean => {
	const protocol = URL.canParse(value) ? new URL(value).protocol : '';
	return protocol === 'http:' || protocol === 'https:';
};

// '' from an empty input means "not set".
const optionalText = (max: number, label: string) =>
	z.preprocess(
		(value) => (typeof value === 'string' ? value.trim() || undefined : value),
		z.string().max(max, `${label} is too long`).optional(),
	);

const linkSchema = z.preprocess(
	(value) => (typeof value === 'string' ? value.trim() || undefined : value),
	z.string().max(500, 'A link is too long').refine(isWebUrl, 'Links must start with http:// or https://').optional(),
);

const imageSchema = z.string().refine(isSafeFilename, 'Invalid image').nullish();

const inputSchema = z.object({
	name: z.string().trim().min(1, 'Enter a name').max(100, 'The name is too long'),
	homearea: optionalText(80, 'The home area'),
	bio: optionalText(2000, 'The bio'),
	links: z.object(Object.fromEntries(Object.keys(PAGE_LINKS).map((key) => [key, linkSchema]))).partial().optional(),
	genres: z.array(z.custom<Genre>(isGenre, 'Unknown genre')).max(MAX_PAGE_TAGS, `Pick at most ${MAX_PAGE_TAGS} genres`).optional(),
	mediums: z.array(z.custom<Medium>(isMedium, 'Unknown medium')).max(MAX_PAGE_TAGS, `Pick at most ${MAX_PAGE_TAGS} mediums`).optional(),
	capacity: z.preprocess(
		(value) => (value === '' || value === null ? undefined : typeof value === 'string' ? Number(value) : value),
		z.number({ error: 'Capacity must be a number' }).int('Capacity must be a whole number').min(1, 'Capacity must be at least 1').max(100000, 'Capacity is too high').optional(),
	),
	accessibility: optionalText(500, 'The accessibility note'),
	parking: optionalText(500, 'The parking note'),
	address: optionalText(200, 'The address'),
	avatar: imageSchema,
	banner: imageSchema,
});

export type PageFieldValues = {
	name: string;
	homearea: string | null;
	bio: string | null;
	links: PageLinks;
	genres: Genre[];
	mediums: Medium[];
	capacity: number | null;
	accessibility: string | null;
	parking: string | null;
	address: string | null;
	avatar?: string | null;
	banner?: string | null;
};

export type PageFieldsResult = { ok: true; fields: PageFieldValues } | { ok: false; error: string };

// Everything a manager may edit; the handle is set once, from the name, when the page is
// created. A venue needs an address. Fields that don't belong to the page type are cleared. avatar and banner are
// filenames in the page's folder; left out, they are not changed.
export const parsePageFields = (input: unknown, type: PageType): PageFieldsResult => {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

	const data = parsed.data;
	const isVenue = type === 'venue';
	if (isVenue && !data.address) return { ok: false, error: 'Enter the venue’s address' };
	const links: PageLinks = {};
	for (const [key, url] of Object.entries(data.links ?? {})) {
		if (url) links[key as PageLinkKey] = url;
	}

	return {
		ok: true,
		fields: {
			name: data.name,
			homearea: data.homearea ?? null,
			bio: data.bio ?? null,
			links,
			genres: type === 'visual_artist' ? [] : [...new Set(data.genres ?? [])],
			mediums: type === 'visual_artist' ? [...new Set(data.mediums ?? [])] : [],
			capacity: isVenue ? (data.capacity ?? null) : null,
			accessibility: isVenue ? (data.accessibility ?? null) : null,
			parking: isVenue ? (data.parking ?? null) : null,
			address: isVenue ? (data.address ?? null) : null,
			...(data.avatar !== undefined && { avatar: data.avatar }),
			...(data.banner !== undefined && { banner: data.banner }),
		},
	};
};

// Stored links come from the database as JSON, so only known keys with web URLs are shown.
export const readPageLinks = (links: unknown): { key: PageLinkKey; label: string; url: string }[] => {
	if (typeof links !== 'object' || links === null) return [];
	return Object.entries(links).flatMap(([key, url]) =>
		Object.hasOwn(PAGE_LINKS, key) && typeof url === 'string' && isWebUrl(url)
			? [{ key: key as PageLinkKey, label: PAGE_LINKS[key as PageLinkKey], url }]
			: [],
	);
};
