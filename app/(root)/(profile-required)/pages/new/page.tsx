import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/app/data/currentUser';
import PageForm, { emptyPageForm } from '@/components/Pages/PageForm';
import { peekQuota } from '@/lib/plans/quota';
import { remainingMessage } from '@/lib/plans/quotaMessage';

export const metadata: Metadata = { title: 'Create a page - Lehigh Valley Art & Music' };

export default async function NewPage() {
	const userdetailsid = (await currentUser()).userdetails?.id;
	const hint = userdetailsid ? remainingMessage(await peekQuota(userdetailsid, 'page')) : null;

	return (
		<div className='lvartsmusic-card flex flex-col gap-4 p-5'>
			<h1 className='text-2xl font-bold'>Create a page</h1>
			<p className='text-sm text-lvartsmusic-muted'>You can add a picture and a banner after the page is created.</p>
			{hint && <p className='text-sm'>{hint} <Link href='/pricing' className='underline'>See plans</Link></p>}
			<PageForm initial={emptyPageForm}/>
		</div>
	);
}
