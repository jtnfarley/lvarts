import { prisma } from '@/prisma';
import { sendPlanNotice } from '@/lib/plans/billingMail';
import { decideGrace } from '@/lib/plans/stripeSync';
import { decideCompReminder } from '@/lib/plans/comp';

// The daily job for failed payments: a reminder with 7 days of grace left, then the downgrade
// to Free when grace runs out. The downgrade only changes the status; no content is touched.
// The row keeps graceuntil, so a later invoice.paid restores the plan.
export const runGraceChecks = async (now: Date = new Date()): Promise<{ reminded: number; downgraded: number }> => {
	const rows = await prisma.subscriptions.findMany({
		where: { status: 'past_due' },
		select: { userdetailsid: true, plan: true, status: true, graceuntil: true, graceremindedat: true },
	});
	let reminded = 0;
	let downgraded = 0;

	for (const row of rows) {
		const action = decideGrace(row, now);
		if (!action) continue;

		// Guarded by status so a payment that lands meanwhile is not overwritten.
		const { count } = await prisma.subscriptions.updateMany({
			where: { userdetailsid: row.userdetailsid, status: 'past_due' },
			data: action === 'downgrade' ? { status: 'canceled', updatedat: now } : { graceremindedat: now, updatedat: now },
		});
		if (!count) continue;

		await sendPlanNotice(row.userdetailsid, action === 'downgrade' ? 'downgraded' : 'grace_reminder', row.plan, row.graceuntil);
		if (action === 'downgrade') downgraded += 1;
		else reminded += 1;
	}
	return { reminded, downgraded };
};

// A week before a grant (comp) ends, one email with the pricing link. When it ends the member
// resolves to Free on their own (resolvePlan), so nothing else needs to run.
export const runCompReminders = async (now: Date = new Date()): Promise<{ compReminded: number }> => {
	const rows = await prisma.subscriptions.findMany({
		where: { status: 'comp', compremindedat: null, compuntil: { gt: now } },
		select: { userdetailsid: true, plan: true, status: true, compuntil: true, compremindedat: true },
	});
	let compReminded = 0;
	for (const row of rows) {
		if (!decideCompReminder(row, now)) continue;
		const { count } = await prisma.subscriptions.updateMany({
			where: { userdetailsid: row.userdetailsid, status: 'comp', compremindedat: null },
			data: { compremindedat: now, updatedat: now },
		});
		if (!count) continue;
		await sendPlanNotice(row.userdetailsid, 'comp_ending', row.plan, row.compuntil);
		compReminded += 1;
	}
	return { compReminded };
};
