import Link from 'next/link';
import type { ManagedPage } from '@/app/data/pages';
import Avatar from '@/components/shared/Avatar';
import { isPageType, PAGE_TYPES, pageImageUrl } from '@/lib/pages/pageTypes';

export default function YourPagesList(props: { pages: ManagedPage[] }) {
	if (!props.pages.length) return <p className='text-sm text-lvartsmusic-muted'>You don&apos;t manage any pages yet.</p>;

	return (
		<ul className='flex flex-col gap-3'>
			{props.pages.map((page) => (
				<li key={page.id}>
					<Link href={`/p/${page.handle}`} className='flex items-center gap-3'>
						<Avatar imageUrl={pageImageUrl(page.id, page.avatar)} displayName={page.name} handle={page.handle} size='sm'/>
						<span className='min-w-0'>
							<span className='block truncate font-semibold'>{page.name}</span>
							<span className='block text-xs text-lvartsmusic-muted'>
								{isPageType(page.type) ? PAGE_TYPES[page.type] : 'Page'} · {page.role === 'owner' ? 'Owner' : 'Manager'}
							</span>
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
