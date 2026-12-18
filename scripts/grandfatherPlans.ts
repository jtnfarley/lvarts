import { prisma } from '@/prisma';
import { planLimit, usageQuery } from '@/lib/plans/quota';

// Records, for every member above a Free limit when plans launch, how many audio tracks and
// art posts they had, so they keep room for that many (lib/plans/quota.ts effectiveLimit).
// Run once in the deploy that ships plans. Safe to run again: a member who already has a
// row is skipped, so an override never grows.
// Usage: npm run plans:grandfather

const countFor = async (userdetailsid: number, kind: 'audio' | 'art', now: Date): Promise<number> => {
	const [{ used }] = await prisma.$queryRaw<{ used: number }[]>(usageQuery(kind, userdetailsid, { now }));
	return used;
};

const main = async (): Promise<void> => {
	const now = new Date();
	const members = await prisma.userdetails.findMany({ select: { id: true }, orderBy: { id: 'asc' } });
	const existing = new Set((await prisma.planlimitoverrides.findMany({ select: { userdetailsid: true } })).map((row) => row.userdetailsid));
	let created = 0;

	for (const { id } of members) {
		if (existing.has(id)) continue;
		const audio = await countFor(id, 'audio', now);
		const art = await countFor(id, 'art', now);
		const audioOver = audio > (planLimit('free', 'audio') ?? Infinity);
		const artOver = art > (planLimit('free', 'art') ?? Infinity);
		if (!audioOver && !artOver) continue;

		await prisma.planlimitoverrides.create({
			data: { userdetailsid: id, grandfatheredat: now, audiotracks: audioOver ? audio : null, artposts: artOver ? art : null },
		});
		created += 1;
		console.log(`member ${id}: audio ${audio}, art ${art}`);
	}

	console.log(`${created} members grandfathered, ${existing.size} already had a row, ${members.length} checked`);
};

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
