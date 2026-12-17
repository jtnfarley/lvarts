import { prisma } from '@/prisma';
import { escapeLike } from '@/lib/searchProfiles';

// A plain module, not a 'use server' file; app/actions/search.ts is the public entry point.

export type PageResult = {
    id: number;
    handle: string;
    name: string;
    type: string;
    avatar: string | null;
    homearea: string | null;
    verified: boolean;
};

export const PAGE_RESULT_LIMIT = 50;

// Placeholder pages (nobody manages them yet) only show up when the name or handle is
// searched for exactly, so they don't crowd out real pages.
export const searchPages = async (queryString: string, limit = PAGE_RESULT_LIMIT): Promise<PageResult[]> => {
    const term = queryString.trim().replace(/^[@#]+/, '');

    if (!term) {
        return [];
    }

    const contains = `%${escapeLike(term)}%`;
    const startsWith = `${escapeLike(term)}%`;

    return prisma.$queryRaw<PageResult[]>`
        SELECT pg.id, pg.handle, pg.name, pg.type, pg.avatar, pg.homearea, pg.verified
        FROM pages pg
        WHERE (
            pg.handle ILIKE ${contains}
            OR pg.name ILIKE ${contains}
            OR COALESCE(pg.homearea, '') ILIKE ${contains}
        )
        AND (pg.claimed OR lower(pg.handle) = lower(${term}) OR lower(pg.name) = lower(${term}))
        ORDER BY
            CASE
                WHEN lower(pg.handle) = lower(${term}) OR lower(pg.name) = lower(${term}) THEN 0
                WHEN pg.handle ILIKE ${startsWith} OR pg.name ILIKE ${startsWith} THEN 1
                ELSE 2
            END,
            (SELECT count(*) FROM pagefollows pf WHERE pf.pageid = pg.id) DESC,
            pg.id
        LIMIT ${limit}
    `;
};
