import type { Metadata } from 'next';
import PageForm, { emptyPageForm } from '@/components/Pages/PageForm';

export const metadata: Metadata = { title: 'Create a page - Lehigh Valley Art & Music' };

export default function NewPage() {
	return (
		<div className='lvartsmusic-card flex flex-col gap-4 p-5'>
			<h1 className='text-2xl font-bold'>Create a page</h1>
			<p className='text-sm text-lvartsmusic-muted'>You can add a picture and a banner after the page is created.</p>
			<PageForm initial={emptyPageForm}/>
		</div>
	);
}
