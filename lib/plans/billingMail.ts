import { prisma } from '@/prisma';
import { sendEmail } from '@/lib/mail';
import { isPlanKey, PLANS } from '@/lib/plans/plans';
import type { Notice } from '@/lib/plans/stripeSync';

// Billing emails to the member. Best effort: the subscription row is already written, so a
// failed send is logged and never undoes it.

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

const formatDay = (date: Date | null) =>
	date ? date.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' }) : 'soon';

const MESSAGES: Record<Exclude<Notice, null>, (planName: string, graceUntil: Date | null) => { subject: string; lines: string[] }> = {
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
	downgraded: (planName) => ({
		subject: `Your ${planName} plan has ended`,
		lines: [
			`Your ${planName} plan has ended and your account is now on Free.`,
			`Nothing you've posted is hidden or deleted. Where you're over a Free limit, you can't add more of that kind until you're back under it or upgrade again:`,
			`${siteUrl()}/pricing`,
		],
	}),
};

export const sendPlanNotice = async (userdetailsid: number, notice: Exclude<Notice, null>, plan: string, graceUntil: Date | null): Promise<void> => {
	try {
		const member = await prisma.userdetails.findUnique({ where: { id: userdetailsid }, select: { User: { select: { email: true } } } });
		const email = member?.User.email;
		if (!email) return;
		const { subject, lines } = MESSAGES[notice](isPlanKey(plan) ? PLANS[plan].name : 'paid', graceUntil);
		await sendEmail(email, subject, lines.join('\n\n'));
	} catch (error) {
		console.error(`Could not send the ${notice} email to member ${userdetailsid}`, error);
	}
};
