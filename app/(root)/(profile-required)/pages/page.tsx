import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/app/data/currentUser';
import { getPagesManagedBy } from '@/app/data/pages';
import YourPagesList from '@/components/Pages/YourPagesList';

export const metadata: Metadata = { title: 'Your pages - Lehigh Valley Art & Music' };

export default async function YourPages() {
	const user = await currentUser();
	const pages = user.userdetails ? await getPagesManagedBy(user.userdetails.id) : [];

	return (
		<div className='lvartsmusic-card flex flex-col gap-4 p-5'>
			<div className='flex items-center justify-between gap-3'>
				<h1 className='text-2xl font-bold'>Your pages</h1>
				<Link href='/pages/new' className='rounded-full bg-orange px-3.5 py-1.5 text-sm font-semibold text-white'>Create a page</Link>
			</div>
			<p className='text-sm text-lvartsmusic-muted'>Pages are for bands, visual artists, venues and businesses, separate from your own profile.</p>
			<YourPagesList pages={pages}/>
		</div>
	);
}
