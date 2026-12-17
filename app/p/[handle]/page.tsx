import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLoggedIn } from '@/app/data/currentUser';
import { getPageByHandle } from '@/app/data/pages';
import PageProfile from '@/components/Pages/PageProfile';
import { canManagePage } from '@/lib/auth/canManagePage';

type Params = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
	const page = await getPageByHandle((await params).handle);
	return { title: page ? `${page.name} - Lehigh Valley Art & Music` : 'Page not found' };
}

export default async function PublicPage({ params }: Params) {
	const page = await getPageByHandle((await params).handle);
	if (!page) notFound();

	const viewerId = (await isLoggedIn())?.userdetails?.id;
	const canManage = viewerId !== undefined && (await canManagePage(viewerId, page.id));

	return <PageProfile page={page} canManage={canManage}/>;
}
