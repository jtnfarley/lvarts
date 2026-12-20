import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma';
import { easternParts, easternWallTimeToDate } from '@/lib/cards/text';
import type { PlanKey, PlanLimits, QuotaCheck, QuotaError, QuotaKind } from '@/lib/models/plans';
import { PLANS } from '@/lib/plans/plans';
import { resolvePlan } from '@/lib/plans/resolve';
import { SHOW_MEMBERSHIPS } from '@/constants/features';

// Plan quotas. A plain module, not 'use server': callers pass the acting member from the
// session, after their own auth and ownership checks. The daily anti-spam caps in
// lib/aiUsage.ts are separate and still apply.
//
// Whose plan applies: an item posted as a page counts against the page's owner, anything
// else against the member. A plan holder's count covers their own posts plus every post
// made as a page they own, whoever made it. Private posts count; deleted posts are gone.

const LIMIT_FIELD: Record<QuotaKind, keyof PlanLimits> = {
	page: 'pages',
	manager: 'managersPerPage',
	audio: 'audioTracks',
	art: 'artPosts',
	zine: 'zinePostsPerMonth',
};

// Launch counts kept for members who were above the Free limits (scripts/grandfatherPlans.ts).
const OVERRIDE_COLUMN: Partial<Record<QuotaKind, 'audiotracks' | 'artposts'>> = {
	audio: 'audiotracks',
	art: 'artposts',
};

export const planLimit = (planKey: PlanKey, kind: QuotaKind): number | null => PLANS[planKey].limits[LIMIT_FIELD[kind]];

// A grandfathered count raises the limit only while the member is still above the plan's
// limit. Once they are back within it the override is cleared for good, so it never grows.
export const effectiveLimit = (limit: number | null, override: number | null, used: number): { limit: number | null; clearOverride: boolean } => {
	if (limit === null) return { limit: null, clearOverride: false };
	if (override === null) return { limit, clearOverride: false };
	if (used <= limit) return { limit, clearOverride: true };
	return { limit: Math.max(limit, override), clearOverride: false };
};

// The whole decision once the count is known: room for one more unless the limit is reached.
export const decideQuota = (kind: QuotaKind, planKey: PlanKey, used: number, override: number | null): { check: QuotaCheck; clearOverride: boolean } => {
	const { limit, clearOverride } = effectiveLimit(planLimit(planKey, kind), override, used);
	return {
		check: { allowed: limit === null || used < limit, kind, used, limit, planKey, planName: PLANS[planKey].name },
		clearOverride,
	};
};

// Midnight on the 1st of this month, Eastern time: zine limits are per calendar month.
export const zineMonthStart = (now: Date): Date => {
	const { year, month } = easternParts(now);
	return easternWallTimeToDate(year, month, 1);
};

type NewPostFields = {
	id?: unknown;
	posttype?: unknown;
	postfile?: unknown;
	postfiles?: unknown;
	trackname?: unknown;
	isgalleryfile?: unknown;
};

// Which quota a new post uses, if any. Edits, events, comments and ordinary posts use none.
// The post form sends audio as type 'post' with a track name, the same rule saveTrustedPost uses.
export const newPostQuotaKind = (post: NewPostFields, pageType: string | null): QuotaKind | null => {
	if (post.id !== undefined) return null;
	const posttype = post.posttype ?? 'post';
	if (posttype === 'zine') return 'zine';
	if (posttype !== 'post') return null;
	if (post.trackname && post.postfile) return 'audio';

	const hasImage = Array.isArray(post.postfiles) ? post.postfiles.length > 0 : Boolean(post.postfile);
	if (hasImage && (post.isgalleryfile === true || pageType === 'visual_artist')) return 'art';
	return null;
};

// Posts the plan holder pays for: made as a page they own, or their own posts not made as a page.
const holderPostsSql = (holderId: number): Prisma.Sql => Prisma.sql`(
	(p.pageid IS NOT NULL AND EXISTS (
		SELECT 1 FROM pagemanagers owner WHERE owner.pageid = p.pageid AND owner.role = 'owner' AND owner.userdetailsid = ${holderId}
	))
	OR (p.pageid IS NULL AND (
		SELECT ut.userdetailsid FROM usertoposts ut WHERE ut.postid = p.id ORDER BY ut.id LIMIT 1
	) = ${holderId})
)`;

const POST_KIND_SQL: Record<'audio' | 'art' | 'zine', (monthStart: Date) => Prisma.Sql> = {
	audio: () => Prisma.sql`EXISTS (SELECT 1 FROM audiotracks a WHERE a.postid = p.id)`,
	// A multi-image post is one row, so it counts once. Photos in ordinary posts don't count.
	art: () => Prisma.sql`pt.posttype = 'post'
		AND p.postfile IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM audiotracks a WHERE a.postid = p.id)
		AND (p.isgalleryfile IS TRUE OR EXISTS (SELECT 1 FROM pages pg WHERE pg.id = p.pageid AND pg.type = 'visual_artist'))`,
	zine: (monthStart) => Prisma.sql`pt.posttype = 'zine' AND p.createdat >= ${monthStart}`,
};

export const usageQuery = (kind: QuotaKind, holderId: number, options: { pageId?: number; now: Date }): Prisma.Sql => {
	if (kind === 'page') {
		return Prisma.sql`SELECT COUNT(*)::int AS used FROM pagemanagers WHERE userdetailsid = ${holderId} AND role = 'owner'`;
	}
	if (kind === 'manager') {
		return Prisma.sql`SELECT COUNT(*)::int AS used FROM pagemanagers WHERE pageid = ${options.pageId ?? 0} AND role = 'manager'`;
	}
	return Prisma.sql`
		SELECT COUNT(*)::int AS used
		FROM posts p
		JOIN posttypes pt ON pt.id = p.posttypeid
		WHERE ${holderPostsSql(holderId)}
			AND ${POST_KIND_SQL[kind](zineMonthStart(options.now))}
	`;
};

// The page's owner, or the acting member when there is no page or the page has no owner.
const planHolderFor = async (actorId: number, pageId: number | null | undefined): Promise<number> => {
	if (!pageId) return actorId;
	const owner = await prisma.pagemanagers.findFirst({ where: { pageid: pageId, role: 'owner' }, select: { userdetailsid: true } });
	return owner?.userdetailsid ?? actorId;
};

export const loadPlanKey = async (userdetailsid: number, now: Date = new Date()): Promise<PlanKey> => {
	const subscription = await prisma.subscriptions.findUnique({
		where: { userdetailsid },
		select: { plan: true, status: true, graceuntil: true, compuntil: true },
	});
	return resolvePlan(subscription, now);
};

// Whether the plan holder can add one more item of this kind. pageId is the page a post is
// made as (already checked by the caller), or the page a manager is added to.
const readQuota = async (actorId: number, kind: QuotaKind, options: { pageId?: number | null }) => {
	const now = new Date();
	const holderId = kind === 'page' ? actorId : await planHolderFor(actorId, options.pageId);
	const planKey = await loadPlanKey(holderId, now);

	const [{ used }] = await prisma.$queryRaw<{ used: number }[]>(usageQuery(kind, holderId, { pageId: options.pageId ?? undefined, now }));

	const overrideColumn = OVERRIDE_COLUMN[kind];
	const overrides = overrideColumn
		? await prisma.planlimitoverrides.findUnique({ where: { userdetailsid: holderId }, select: { audiotracks: true, artposts: true } })
		: null;
	const { check, clearOverride } = decideQuota(kind, planKey, used, overrideColumn ? overrides?.[overrideColumn] ?? null : null);
	return { check, holderId, overrideColumn: clearOverride ? overrideColumn : undefined };
};

// While memberships are hidden no plan limits apply, so the forms show no "left" hints either.
const unlimitedQuota = (kind: QuotaKind): QuotaCheck => ({ allowed: true, kind, used: 0, limit: null, planKey: 'free', planName: PLANS.free.name });

// The gate inside a mutation. A grandfathered count the member no longer needs is cleared here.
export const checkQuota = async (actorId: number, kind: QuotaKind, options: { pageId?: number | null } = {}): Promise<QuotaCheck> => {
	if (!SHOW_MEMBERSHIPS) return unlimitedQuota(kind);
	const { check, holderId, overrideColumn } = await readQuota(actorId, kind, options);
	if (overrideColumn) {
		await prisma.planlimitoverrides.update({ where: { userdetailsid: holderId }, data: overrideColumn === 'audiotracks' ? { audiotracks: null } : { artposts: null } });
	}
	return check;
};

// The same answer without writing anything, for "3 of 5 tracks left" before a form is filled in.
export const peekQuota = async (actorId: number, kind: QuotaKind, options: { pageId?: number | null } = {}): Promise<QuotaCheck> =>
	SHOW_MEMBERSHIPS ? (await readQuota(actorId, kind, options)).check : unlimitedQuota(kind);

// The typed error a blocked action returns; only called when check.allowed is false, so limit is set.
export const toQuotaError = (check: QuotaCheck): QuotaError => ({
	error: 'quota',
	kind: check.kind,
	used: check.used,
	limit: check.limit ?? check.used,
	planName: check.planName,
});
