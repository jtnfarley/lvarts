import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/app/data/currentUser';
import BlockedUsers from '@/components/forms/BlockedUsers';
import ExportData from '@/components/forms/ExportData';
import NotificationSettingsForm from '@/components/forms/NotificationSettingsForm';
import RsvpVisibilityForm from '@/components/forms/RsvpVisibilityForm';
import YourPagesList from '@/components/Pages/YourPagesList';
import { getPagesManagedBy } from '@/app/data/pages';
import { getMyUpcomingRsvps } from '@/app/data/rsvps';
import { isRsvpVisibility } from '@/lib/events/rsvp';
import { loadRsvpVisibility } from '@/lib/events/rsvpStore';
import { formatDate } from '@/lib/utils';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import { getBlockedUsers } from '@/lib/blocks';
import { getNotificationSettings } from '@/lib/notificationSettings';

export const metadata: Metadata = {
	title: 'Settings - Lehigh Valley Art & Music',
	description: 'Your account settings',
};

export default async function Settings() {
	const user = await currentUser();
	if (!user.userdetails) return null;

	const [blockedUsers, notificationSettings, plans, savedVisibility, pages] = await Promise.all([
		getBlockedUsers(user.userdetails.id),
		getNotificationSettings(user.userdetails.id),
		getMyUpcomingRsvps(),
		loadRsvpVisibility(user.userdetails.id),
		getPagesManagedBy(user.userdetails.id),
	]);
	const rsvpVisibility = isRsvpVisibility(savedVisibility) ? savedVisibility : 'followers';

	return (
		<div className="rounded-box lvartsmusic-card p-3 md:p-5">
			<h1 className="text-2xl font-bold">Settings</h1>
			{SHOW_MEMBERSHIPS && (
				<section className="mt-6">
					<h2 className="text-lg font-semibold">Membership</h2>
					<p className="mt-1 text-sm">
						<Link href="/settings/plan" className="text-lvartsmusic-accent underline">Your plan, usage and billing</Link>
					</p>
				</section>
			)}
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Push notifications</h2>
				<p className="mt-1 text-sm text-lvartsmusic-muted">
					Choose which activity sends a push to the mobile app. Your notifications list on the site
					always shows everything.
				</p>
				<NotificationSettingsForm settings={notificationSettings} />
			</section>
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Going and Interested</h2>
				<p className="mt-1 text-sm text-lvartsmusic-muted">
					Who can see which events you marked. Everyone can see the totals; this decides who sees your name.
				</p>
				<RsvpVisibilityForm visibility={rsvpVisibility} />
				<h3 className="mt-5 font-semibold">Your plans</h3>
				{plans.length === 0 ? (
					<p className="mt-1 text-sm text-lvartsmusic-muted">You haven&apos;t marked any upcoming events.</p>
				) : (
					<ul className="mt-2 flex flex-col gap-2 text-sm">
						{plans.map((plan) => (
							<li key={plan.eventId}>
								<Link href={`/post/${plan.postId}`} className="font-semibold">{plan.eventName ?? 'Event'}</Link>
								<span className="text-lvartsmusic-muted">
									{' · '}{formatDate(plan.eventDate)}{plan.venueName && ` · ${plan.venueName}`}{' · '}{plan.status === 'going' ? 'Going' : 'Interested'}
								</span>
							</li>
						))}
					</ul>
				)}
			</section>
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Your pages</h2>
				<p className="mt-1 mb-3 text-sm text-lvartsmusic-muted">
					Pages you own or manage. <Link href="/pages/new" className="text-lvartsmusic-accent underline">Create a page</Link>
				</p>
				<YourPagesList pages={pages} />
			</section>
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Blocked users</h2>
				<p className="mt-1 text-sm text-lvartsmusic-muted">
					You don&apos;t see posts or notifications from people you block, and they can&apos;t follow you.
				</p>
				<BlockedUsers users={blockedUsers} />
			</section>
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Your data</h2>
				<p className="mt-1 text-sm text-lvartsmusic-muted">
					We&apos;ll email you a link to download a copy of your profile, posts, comments, likes, follows and
					more as a JSON file. Your uploaded files are listed as links.
				</p>
				<ExportData />
			</section>
			<section className="mt-8">
				<h2 className="text-lg font-semibold">Account</h2>
				{user.email && (
					<p className="mt-1 text-sm text-lvartsmusic-muted">
						Signed in as <span className="font-semibold">{user.email}</span>
					</p>
				)}
				<p className="mt-1 text-sm">
					<Link href="/profile" className="text-lvartsmusic-accent underline">
						Edit your profile or delete your account
					</Link>
				</p>
			</section>
		</div>
	);
}
