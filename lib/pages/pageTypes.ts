import imageUrl from '@/constants/imageUrl';
import { HANDLE_MAX_LENGTH, normalizeHandle } from '@/lib/handles';
import { pageFolder } from '@/lib/userdir';

// Labels and helpers safe to use in the browser.

// The handle a page's name turns into; the server adds _2, _3… when it is taken.
// Too short (or no usable letters) gets "_page" so it still makes a valid handle.
export const pageHandleBase = (name: string): string => {
	const base = normalizeHandle(name).slice(0, HANDLE_MAX_LENGTH).replace(/_+$/, '');
	return base.length >= 3 ? base : `${base}_page`.replace(/^_/, '');
};

export const PAGE_TYPES = {
	musician: 'Musician or band',
	visual_artist: 'Visual artist',
	venue: 'Venue',
	business: 'Business',
} as const;
export type PageType = keyof typeof PAGE_TYPES;

export const isPageType = (value: unknown): value is PageType => typeof value === 'string' && Object.hasOwn(PAGE_TYPES, value);

export const PAGE_LINKS = {
	website: 'Website',
	instagram: 'Instagram',
	facebook: 'Facebook',
	bandcamp: 'Bandcamp',
	spotify: 'Spotify',
	youtube: 'YouTube',
	tickets: 'Tickets',
} as const;
export type PageLinkKey = keyof typeof PAGE_LINKS;
export type PageLinks = Partial<Record<PageLinkKey, string>>;

export const MAX_PAGE_TAGS = 5;

export const pageImageUrl = (pageId: number, filename: string | null | undefined): string | null =>
	filename ? `${imageUrl}/${pageFolder(pageId)}/${encodeURIComponent(filename)}` : null;
