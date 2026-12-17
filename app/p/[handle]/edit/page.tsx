import { notFound } from 'next/navigation';
import { currentUser } from '@/app/data/currentUser';
import { getPageByHandle } from '@/app/data/pages';
import PageForm, { type PageFormValues } from '@/components/Pages/PageForm';
import PageImagesForm from '@/components/Pages/PageImagesForm';
import { canManagePage } from '@/lib/auth/canManagePage';
import { readPageLinks } from '@/lib/pages/pageFields';
import { isPageType } from '@/lib/pages/pageTypes';

export default async function EditPage({ params }: { params: Promise<{ handle: string }> }) {
	const user = await currentUser();
	const page = await getPageByHandle((await params).handle);
	const viewerId = user.userdetails?.id;
	if (!page || viewerId === undefined || !(await canManagePage(viewerId, page.id))) notFound();

	const initial: PageFormValues = {
		type: isPageType(page.type) ? page.type : '',
		name: page.name,
		homearea: page.homearea ?? '',
		bio: page.bio ?? '',
		links: Object.fromEntries(readPageLinks(page.links).map((link) => [link.key, link.url])),
		genres: page.genres,
		mediums: page.mediums,
		capacity: page.capacity?.toString() ?? '',
		accessibility: page.accessibility ?? '',
		parking: page.parking ?? '',
		address: page.address ?? '',
	};

	return (
		<div className='flex flex-col gap-5'>
			<h1 className='text-2xl font-bold'>Edit {page.name}</h1>
			<section className='lvartsmusic-card p-5'>
				<PageImagesForm pageId={page.id} avatar={page.avatar} banner={page.banner}/>
			</section>
			<section className='lvartsmusic-card p-5'>
				<PageForm pageId={page.id} handle={page.handle} initial={initial}/>
			</section>
		</div>
	);
}
