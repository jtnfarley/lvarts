import { prisma } from '@/prisma';
import { sendEmail } from '@/lib/mail';
import { isPlanKey, PLANS } from '@/lib/plans/plans';
import type { Notice } from '@/lib/plans/stripeSync';

export type PlanEmail = Exclude<Notice, null> | 'comp_ending' | 'founding_welcome' | 'hardship_approved' | 'hardship_rejected';

// Billing emails to the member. Best effort: the subscription row is already written, so a
// failed send is logged and never undoes it.

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

const formatDay = (date: Date | null) =>
	date ? date.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' }) : 'soon';

// until is the end of grace for payment emails and the end of the grant for comp emails.
const MESSAGES: Record<PlanEmail, (planName: string, until: Date | null) => { subject: string; lines: string[] }> = {
	payment_failed: (planName, graceUntil) => ({
		subject: `Your ${planName} payment didn't go through`,
		lines: [
			`We couldn't charge your card for your ${planName} plan on Lehigh Valley Art & Music.`,
			`You keep ${planName} until ${formatDay(graceUntil)}. Update your card before then to keep it:`,
			`${siteUrl()}/settings/plan`,
		],
	}),
	grace_reminder: (planName, graceUntil) => ({
		subject: `7 days left to update your card for ${planName}`,
		lines: [
			`Your last ${planName} payment still hasn't gone through. On ${formatDay(graceUntil)} your account moves to Free.`,
			`Update your card here: ${siteUrl()}/settings/plan`,
		],
	}),
	comp_ending: (planName, until) => ({
		subject: `Your free ${planName} months end on ${formatDay(until)}`,
		lines: [
			`Your free ${planName} plan on Lehigh Valley Art & Music ends on ${formatDay(until)}, and your account then moves to Free.`,
			`Nothing you've posted is hidden or deleted. To keep ${planName}, choose a plan here:`,
			`${siteUrl()}/pricing`,
		],
	}),
	founding_welcome: (planName, until) => ({
		subject: 'Thank you, founding member',
		lines: [
			`Thank you for being one of the first to build a page on Lehigh Valley Art & Music.`,
			`Your account has ${planName} free until ${formatDay(until)}, and your profile now shows a Founding member badge for good.`,
			`See what ${planName} includes: ${siteUrl()}/pricing`,
		],
	}),
	hardship_approved: (planName, until) => ({
		subject: `Your ${planName} plan is on us`,
		lines: [
			`We read your request and your account now has ${planName} free until ${formatDay(until)}.`,
			`See your plan and usage: ${siteUrl()}/settings/plan`,
		],
	}),
	hardship_rejected: (planName) => ({
		subject: `About your ${planName} request`,
		lines: [
			`Thank you for asking. We can't offer ${planName} for free right now, but your account stays on Free with everything you've posted.`,
			`If your situation changes, you can ask again from ${siteUrl()}/settings/plan`,
		],
	}),
	downgraded: (planName) => ({
		subject: `Your ${planName} plan has ended`,
		lines: [
			`Your ${planName} plan has ended and your account is now on Free.`,
			`Nothing you've posted is hidden or deleted. Where you're over a Free limit, you can't add more of that kind until you're back under it or upgrade again:`,
			`${siteUrl()}/pricing`,
		],
	}),
};

export const sendPlanNotice = async (userdetailsid: number, notice: PlanEmail, plan: string, until: Date | null): Promise<void> => {
	try {
		const member = await prisma.userdetails.findUnique({ where: { id: userdetailsid }, select: { User: { select: { email: true } } } });
		const email = member?.User.email;
		if (!email) return;
		const { subject, lines } = MESSAGES[notice](isPlanKey(plan) ? PLANS[plan].name : 'paid', until);
		await sendEmail(email, subject, lines.join('\n\n'));
	} catch (error) {
		console.error(`Could not send the ${notice} email to member ${userdetailsid}`, error);
	}
};
