import { prisma } from '@/prisma';
import { makeFoundingMember } from '@/lib/plans/comp';
import { sendPlanNotice } from '@/lib/plans/billingMail';

// Run once when paid plans launch: every member who owns a page becomes a founding member
// (a badge for good) and gets Artist free for 3 months, unless they already pay or have a
// longer grant. Safe to run again: members who are already founding members are skipped.
// Usage: npm run plans:founding -- [--dry-run]

const main = async (): Promise<void> => {
	const dryRun = process.argv.includes('--dry-run');
	const now = new Date();
	const owners = await prisma.userdetails.findMany({
		where: { foundingmember: false, pagemanagers: { some: { role: 'owner' } } },
		select: { id: true, handle: true },
		orderBy: { id: 'asc' },
	});
	console.log(`${owners.length} page owners are not founding members yet${dryRun ? ' (dry run, nothing written)' : ''}`);
	if (dryRun) return;

	const counts = { granted: 0, paying: 0, has_grant: 0 };
	for (const owner of owners) {
		const result = await makeFoundingMember(owner.id, now);
		counts[result] += 1;
		console.log(`@${owner.handle ?? owner.id}: ${result}`);
		if (result === 'granted') {
			const row = await prisma.subscriptions.findUnique({ where: { userdetailsid: owner.id }, select: { plan: true, compuntil: true } });
			if (row) await sendPlanNotice(owner.id, 'founding_welcome', row.plan, row.compuntil);
		}
	}
	console.log(`granted ${counts.granted}, already paying ${counts.paying}, already had a longer grant ${counts.has_grant}`);
};

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
