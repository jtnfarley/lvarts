import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLoggedIn } from '@/app/data/currentUser';
import { getPageByHandle, getPageFollowState } from '@/app/data/pages';
import { getPageGigs, getPagePosts, getVenueEvents } from '@/app/data/posts';
import EventsByMonth from '@/components/Events/EventsByMonth';
import PagePosts from '@/components/Pages/PagePosts';
import PageProfile from '@/components/Pages/PageProfile';
import { canManagePage } from '@/lib/auth/canManagePage';
import { pageBadge } from '@/lib/plans/plans';
import { getPageOwnerPlan } from '@/app/data/plans';
import { SHOW_MEMBERSHIPS } from '@/constants/features';
import type User from '@/lib/models/user';
import type UserDetails from '@/lib/models/userDetails';

type Params = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
	const page = await getPageByHandle((await params).handle);
	return { title: page ? `${page.name} - Lehigh Valley Art & Music` : 'Page not found' };
}

export default async function PublicPage({ params }: Params) {
	const page = await getPageByHandle((await params).handle);
	if (!page) notFound();

	const session = await isLoggedIn();
	const viewerId = session?.userdetails?.id;
	const [canManage, follow, posts, events, ownerPlan] = await Promise.all([
		viewerId !== undefined && canManagePage(viewerId, page.id),
		getPageFollowState(page.id, viewerId),
		getPagePosts(page.id),
		// A venue page's events come from the venue record an admin linked it to; an act's
		// are the events it is in the lineup of.
		page.venueid ? getVenueEvents(page.venueid) : getPageGigs(page.id),
		getPageOwnerPlan(page.id),
	]);
	// The post cards expect a user; a signed-out visitor gets an empty one, like the layout's.
	const user: User = session ?? { userdetails: {} as UserDetails, anonymous: true, id: 0, createdat: new Date(), updatedat: new Date() };
	const googleMapsApiKey = process.env.GOOGLE_MAPS;

	return (
		<div className='flex flex-col gap-5'>
			<PageProfile page={page} canManage={Boolean(canManage)} signedIn={viewerId !== undefined} follow={follow} badge={SHOW_MEMBERSHIPS ? pageBadge(ownerPlan, page.verified) : null}/>
			{events.length > 0 &&
				<section className='flex flex-col gap-3'>
					<h2 className='text-xl font-bold'>Upcoming events</h2>
					<EventsByMonth events={events} signedIn={viewerId !== undefined}/>
				</section>
			}
			<section className='flex flex-col gap-3'>
				<h2 className='text-xl font-bold'>Posts</h2>
				{posts.length > 0 && googleMapsApiKey
					? <PagePosts posts={posts} user={user} googleMapsApiKey={googleMapsApiKey}/>
					: <p className='lvartsmusic-card px-4 py-6 text-center text-lvartsmusic-muted'>No posts yet.</p>
				}
			</section>
		</div>
	);
}
