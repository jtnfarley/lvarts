'use client'

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { setPageImage } from '@/app/actions/pages';
import { uploadViaWorker } from '@/lib/clientUpload';
import { pageImageUrl } from '@/lib/pages/pageTypes';
import { pageFolder } from '@/lib/userdir';
import { compressImage } from '@/lib/utils';

type Kind = 'avatar' | 'banner';
const SIZES: Record<Kind, [number, number]> = { avatar: [400, 400], banner: [1500, 500] };
const LABELS: Record<Kind, string> = { avatar: 'Picture', banner: 'Banner' };

// Uploads straight to the page's own folder, which any manager may write to.
export default function PageImagesForm(props: { pageId: number, avatar: string | null, banner: string | null }) {
	const { pageId } = props;
	const router = useRouter();
	const [images, setImages] = useState<Record<Kind, string | null>>({ avatar: props.avatar, banner: props.banner });
	const [busy, setBusy] = useState<Kind>();
	const [error, setError] = useState<string>();

	const save = async (kind: Kind, file: File | undefined | null) => {
		setBusy(kind);
		setError(undefined);
		try {
			let filename: string | null = null;
			if (file) {
				const [width, height] = SIZES[kind];
				const dataUrl = await compressImage(file, width, height);
				if (!dataUrl) throw new Error('Image could not be read');
				// A new name each time, so the CDN never serves an old copy.
				filename = `${kind}-${Date.now()}.webp`;
				const blob = await (await fetch(dataUrl)).blob();
				await uploadViaWorker(new File([blob], filename, { type: 'image/webp' }), pageFolder(pageId));
			}
			const result = await setPageImage(pageId, kind, filename);
			if (!result.ok) return setError(result.error);
			setImages((current) => ({ ...current, [kind]: filename }));
			router.refresh();
		} catch (uploadError) {
			console.error('Page image upload failed', uploadError);
			setError('The image could not be uploaded. Please try again.');
		} finally {
			setBusy(undefined);
		}
	};

	return (
		<div className='flex flex-col gap-4'>
			{(['avatar', 'banner'] as const).map((kind) => {
				const url = pageImageUrl(pageId, images[kind]);
				return (
					<div key={kind} className='flex flex-wrap items-center gap-3'>
						<span className='w-20 text-sm font-semibold uppercase tracking-wide text-gray-500'>{LABELS[kind]}</span>
						{url && <img src={url} alt='' className={kind === 'avatar' ? 'h-16 w-16 rounded-full object-cover' : 'h-16 w-48 rounded-lg object-cover'}/>}
						<label className='cursor-pointer rounded-full border border-lvartsmusic-border px-3 py-1 text-sm'>
							{busy === kind ? 'Uploading…' : url ? 'Replace' : 'Upload'}
							<input type='file' accept='image/jpeg,image/png,image/webp' className='hidden' disabled={busy !== undefined} onChange={(event) => save(kind, event.target.files?.[0])}/>
						</label>
						{url && <button type='button' disabled={busy !== undefined} onClick={() => save(kind, null)} className='text-sm text-rose-500'>Remove</button>}
					</div>
				);
			})}
			{error && <p className='text-sm text-rose-500'>{error}</p>}
		</div>
	);
}
