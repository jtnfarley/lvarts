import { Prisma } from '@prisma/client';
import { isGenre, type Genre } from '@/constants/genres';

export type EventFilters = {
	free?: boolean;
	under20?: boolean;
	allAges?: boolean;
	genre?: Genre;
};

// Accepts page search params or a server action argument, so nothing about the input is assumed.
export const parseEventFilters = (input: unknown): EventFilters => {
	const params: Record<string, unknown> = typeof input === 'object' && input !== null ? { ...input } : {};
	const isOn = (value: unknown) => value === '1' || value === true;

	return {
		free: isOn(params.free),
		under20: isOn(params.under20),
		allAges: isOn(params.allAges),
		genre: isGenre(params.genre) ? params.genre : undefined,
	};
};

// Extra conditions on the `events` table aliased as `ev`. "Under $20" means free or starting
// below $20; pay-what-you-can and unannounced prices are not counted either way.
export const eventFilterSql = ({ free, under20, allAges, genre }: EventFilters): Prisma.Sql => {
	const conditions: Prisma.Sql[] = [];
	if (free) conditions.push(Prisma.sql`ev.pricetype = 'free'`);
	if (under20) conditions.push(Prisma.sql`(ev.pricetype = 'free' OR ev.pricemin < 2000)`);
	if (allAges) conditions.push(Prisma.sql`ev.agepolicy = 'all_ages'`);
	if (genre) conditions.push(Prisma.sql`${genre} = ANY(ev.genres)`);

	return conditions.length ? Prisma.sql`AND ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
};
