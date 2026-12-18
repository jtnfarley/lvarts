import Link from 'next/link';
import { BiSolidBadgeCheck } from 'react-icons/bi';
import Avatar from '@/components/shared/Avatar';
import { GENRES } from '@/constants/genres';
import { MEDIUMS } from '@/constants/mediums';
import { readPageLinks } from '@/lib/pages/pageFields';
import { isPageType, PAGE_TYPES, pageImageUrl } from '@/lib/pages/pageTypes';
import type { getPageByHandle } from '@/app/data/pages';
import ReportButton from '@/components/PostUi/ReportButton';
import PageFollowButton from './PageFollowButton';
import ClaimPageButton from './ClaimPageButton';
import PlanBadge from '@/components/shared/PlanBadge';
import type { PlanBadge as PlanBadgeKind } from '@/lib/models/plans';

type Page = NonNullable<Awaited<ReturnType<typeof getPageByHandle>>>;

const tagLabel = (tag: string): string | undefined =>
	(Object.hasOwn(GENRES, tag) ? GENRES[tag as keyof typeof GENRES] : undefined) ?? (Object.hasOwn(MEDIUMS, tag) ? MEDIUMS[tag as keyof typeof MEDIUMS] : undefined);

// The public header of a page; its posts and events are listed below it by the route.
export default function PageProfile(props: { page: Page, canManage: boolean, signedIn: boolean, follow: { followers: number, isFollowing: boolean }, badge: PlanBadgeKind | null }) {
	const { page, canManage, signedIn, follow, badge } = props;
	const banner = pageImageUrl(page.id, page.banner);
	const tags = [...page.genres, ...page.mediums].flatMap((tag) => tagLabel(tag) ?? []);
	const links = readPageLinks(page.links);
	const venue = page.venues;
	// The page's own address; a page an admin linked to a venue record falls back to the venue's.
	const address = page.address || (venue && [venue.address, venue.cities?.city, venue.states?.stateabbr].filter(Boolean).join(', '));

	return (
		<article className='lvartsmusic-card overflow-hidden'>
			<div className='h-36 bg-lvartsmusic-accent md:h-48'>
				{banner && <img src={banner} alt='' className='h-full w-full object-cover'/>}
			</div>
			<div className='flex flex-col gap-4 p-5'>
				<div className='-mt-16 flex items-end justify-between gap-3'>
					<Avatar imageUrl={pageImageUrl(page.id, page.avatar)} displayName={page.name} handle={page.handle} size='lg' className='h-24 w-24 ring-4 ring-lvartsmusic-background'/>
					{canManage &&
						<div className='flex gap-3 text-sm font-semibold'>
							<Link href={`/p/${page.handle}/edit`}>Edit</Link>
							<Link href={`/p/${page.handle}/managers`}>Managers</Link>
						</div>
					}
				</div>
				<div>
					<h1 className='flex items-center gap-1.5 text-2xl font-bold'>
						{page.name}
						{page.verified && <BiSolidBadgeCheck className='text-sky-500' title='Verified' aria-label='Verified'/>}
						{badge && <PlanBadge badge={badge}/>}
					</h1>
					<p className='text-sm text-lvartsmusic-muted'>
						@{page.handle} · {isPageType(page.type) ? PAGE_TYPES[page.type] : 'Page'}{page.homearea && ` · ${page.homearea}`}
					</p>
				</div>
				<PageFollowButton pageId={page.id} signedIn={signedIn} isFollowing={follow.isFollowing} followers={follow.followers}/>
				{page.bio && <p className='whitespace-pre-line'>{page.bio}</p>}
				{tags.length > 0 &&
					<div className='flex flex-wrap gap-2 text-xs'>
						{tags.map((tag) => <span key={tag} className='rounded-full border border-lvartsmusic-border px-3 py-1'>{tag}</span>)}
					</div>
				}
				{page.type === 'venue' && (address || page.capacity || page.accessibility || page.parking) &&
					<dl className='grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]'>
						{address && <><dt className='font-semibold'>Address</dt><dd>{address}</dd></>}
						{page.capacity && <><dt className='font-semibold'>Capacity</dt><dd>{page.capacity}</dd></>}
						{page.accessibility && <><dt className='font-semibold'>Accessibility</dt><dd>{page.accessibility}</dd></>}
						{page.parking && <><dt className='font-semibold'>Parking</dt><dd>{page.parking}</dd></>}
					</dl>
				}
				{links.length > 0 &&
					<div className='flex flex-wrap gap-3 text-sm font-semibold'>
						{links.map((link) => <a key={link.key} href={link.url} target='_blank' rel='noopener noreferrer nofollow' className='text-blue-600 dark:text-blue-400'>{link.label}</a>)}
					</div>
				}
				{!page.claimed &&
					<div className='flex flex-col gap-2'>
						<p className='text-sm text-lvartsmusic-muted'>Nobody manages this page yet. It was added from an event lineup.</p>
						<ClaimPageButton pageId={page.id} signedIn={signedIn}/>
					</div>
				}
				{signedIn && !canManage && <div><ReportButton target={{ pageid: page.id }} variant='text'/></div>}
			</div>
		</article>
	);
}
