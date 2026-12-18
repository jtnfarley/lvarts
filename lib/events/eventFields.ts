import { z } from 'zod';
import { GENRES, isGenre, type Genre } from '@/constants/genres';

export const PRICE_TYPES = {
	free: 'Free',
	fixed: 'One price',
	range: 'Price range',
	donation: 'Pay what you can',
	tba: 'To be announced',
} as const;

export const AGE_POLICIES = {
	all_ages: 'All ages',
	'18_plus': '18+',
	'21_plus': '21+',
} as const;

export type PriceType = keyof typeof PRICE_TYPES;
export type AgePolicy = keyof typeof AGE_POLICIES;

export const MAX_EVENT_GENRES = 3;
const MAX_PRICE_CENTS = 1_000_000;

export type EventFieldValues = {
	pricetype: PriceType | null;
	pricemin: number | null;
	pricemax: number | null;
	ticketurl: string | null;
	soldout: boolean;
	agepolicy: AgePolicy | null;
	genres: Genre[];
};

export type EventFieldsResult = { ok: true; fields: EventFieldValues } | { ok: false; error: string };

const isWebUrl = (value: string): boolean => {
	const protocol = URL.canParse(value) ? new URL(value).protocol : '';
	return protocol === 'http:' || protocol === 'https:';
};

const amount = z
	.number({ error: 'Enter the price as a number' })
	.int('Prices can have at most two decimals')
	.min(0, 'Prices cannot be negative')
	.max(MAX_PRICE_CENTS, 'That price is too high')
	.nullish();

// An empty select or text box arrives as ''.
const blankAsMissing = (value: unknown) => (value === '' ? undefined : value);

const inputSchema = z.object({
	pricetype: z.preprocess(blankAsMissing, z.enum(Object.keys(PRICE_TYPES) as PriceType[], 'Unknown price type').nullish()),
	pricemin: amount,
	pricemax: amount,
	ticketurl: z.preprocess(
		(value) => (typeof value === 'string' ? value.trim() || undefined : value),
		z.string().max(500, 'Ticket link is too long').refine(isWebUrl, 'Ticket link must start with http:// or https://').nullish(),
	),
	soldout: z.boolean().nullish(),
	agepolicy: z.preprocess(blankAsMissing, z.enum(Object.keys(AGE_POLICIES) as AgePolicy[], 'Unknown age policy').nullish()),
	genres: z
		.array(z.custom<Genre>(isGenre, 'Unknown genre'))
		.max(MAX_EVENT_GENRES, `Pick at most ${MAX_EVENT_GENRES} genres`)
		.nullish(),
});

// Amounts are integer cents. New events must say the price, age policy and genre;
// events created before those fields existed can still be edited without them.
export const parseEventFields = (input: unknown, { isNew }: { isNew: boolean }): EventFieldsResult => {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

	const { pricetype = null, ticketurl = null, soldout, agepolicy = null, genres } = parsed.data;
	const takesAmount = pricetype === 'fixed' || pricetype === 'range';
	const pricemin = takesAmount ? (parsed.data.pricemin ?? null) : null;
	const pricemax = pricetype === 'range' ? (parsed.data.pricemax ?? null) : null;

	if (pricetype === 'fixed' && pricemin === null) return { ok: false, error: 'Enter the price' };
	if (pricetype === 'range') {
		if (pricemin === null || pricemax === null) return { ok: false, error: 'Enter both ends of the price range' };
		if (pricemin > pricemax) return { ok: false, error: 'The lowest price is higher than the highest' };
	}

	const uniqueGenres = [...new Set(genres ?? [])];
	if (isNew) {
		if (!pricetype) return { ok: false, error: 'Choose a price type' };
		if (!agepolicy) return { ok: false, error: 'Choose an age policy' };
		if (!uniqueGenres.length) return { ok: false, error: 'Pick at least one genre' };
	}

	return {
		ok: true,
		fields: { pricetype, pricemin, pricemax, ticketurl, soldout: soldout ?? false, agepolicy, genres: uniqueGenres },
	};
};

const hasText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

// Title, date, venue and map address, required on every event saved through the form (new
// or edited): without a venue no event row is written. The bots and the importer are exempt.
export const eventBasicsError = (input: Record<string, unknown>): string | undefined => {
	if (!hasText(input.eventname)) return 'Enter a title';
	if (!(input.eventdate instanceof Date) || Number.isNaN(input.eventdate.getTime())) return 'Choose a date and time';
	if (!hasText(input.venuename)) return 'Enter a venue';
	if (!hasText(input.address)) return 'Enter the map address';
	return undefined;
};

// What a card or post shows. Rows come from the database, so unknown or missing values show nothing.
export type EventBadgeSource = {
	pricetype?: string | null;
	pricemin?: number | null;
	pricemax?: number | null;
	soldout?: boolean | null;
	agepolicy?: string | null;
};

const formatDollars = (cents: number): string => `$${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`;

export const priceLabel = ({ pricetype, pricemin, pricemax }: EventBadgeSource): string | undefined => {
	if (pricetype === 'free') return 'Free';
	if (pricetype === 'donation') return PRICE_TYPES.donation;
	if (pricetype === 'fixed' && pricemin != null) return formatDollars(pricemin);
	if (pricetype === 'range' && pricemin != null && pricemax != null) {
		return `${formatDollars(pricemin)} to ${formatDollars(pricemax)}`;
	}
	return undefined;
};

export const priceAndAgeBadges = (event: EventBadgeSource): string[] => {
	const price = event.soldout ? 'Sold out' : priceLabel(event);
	const age = Object.entries(AGE_POLICIES).find(([key]) => key === event.agepolicy)?.[1];
	return [price, age].filter((label) => label !== undefined);
};

export const genreLabels = (genres: readonly string[] | null | undefined): string[] =>
	(genres ?? []).filter(isGenre).map((genre) => GENRES[genre]);
