'use client'

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { addPageManager, deletePage, removePageManager, transferPageOwnership } from '@/app/actions/pages';
import type { PageManager } from '@/app/data/pages';
import Avatar from '@/components/shared/Avatar';
import imageUrl from '@/constants/imageUrl';

type Result = { ok: true } | { ok: false; error: string };

export default function PageManagersPanel(props: { pageId: number, pageName: string, managers: PageManager[], viewerId: number, isOwner: boolean }) {
	const { pageId, pageName, managers, viewerId, isOwner } = props;
	const router = useRouter();
	const [handle, setHandle] = useState('');
	const [error, setError] = useState<string>();
	const [isBusy, setIsBusy] = useState(false);

	const run = async (action: () => Promise<Result>, after: () => void, confirmText?: string) => {
		if (confirmText && !window.confirm(confirmText)) return;
		setIsBusy(true);
		setError(undefined);
		try {
			const result = await action();
			if (result.ok) after();
			else setError(result.error);
		} catch (actionError) {
			console.error('Page manager action failed', actionError);
			setError('Something went wrong. Please try again.');
		} finally {
			setIsBusy(false);
		}
	};

	return (
		<div className='flex flex-col gap-5'>
			<ul className='flex flex-col gap-3'>
				{managers.map((manager) => (
					<li key={manager.userdetailsid} className='flex flex-wrap items-center gap-3'>
						<Link href={`/user/${manager.handle}`} className='flex min-w-0 flex-1 items-center gap-3'>
							<Avatar imageUrl={manager.userdir && manager.avatar ? `${imageUrl}/${manager.userdir}/${manager.avatar}` : null} displayName={manager.displayname} handle={manager.handle} size='sm'/>
							<span className='min-w-0'>
								<span className='block truncate font-semibold'>{manager.displayname ?? manager.handle}</span>
								<span className='block text-xs text-lvartsmusic-muted'>{manager.role === 'owner' ? 'Owner' : 'Manager'}</span>
							</span>
						</Link>
						{isOwner && manager.role === 'manager' &&
							<>
								<button type='button' disabled={isBusy} className='text-sm underline' onClick={() => run(() => transferPageOwnership(pageId, manager.userdetailsid), () => router.refresh(),
									`Make ${manager.displayname ?? manager.handle} the owner of ${pageName}? You will stay on as a manager.`)}>
									Make owner
								</button>
								<button type='button' disabled={isBusy} className='text-sm text-rose-500' onClick={() => run(() => removePageManager(pageId, manager.userdetailsid), () => router.refresh())}>
									Remove
								</button>
							</>
						}
						{!isOwner && manager.userdetailsid === viewerId &&
							<button type='button' disabled={isBusy} className='text-sm text-rose-500' onClick={() => run(() => removePageManager(pageId, viewerId), () => router.push('/pages'), `Stop managing ${pageName}?`)}>
								Leave
							</button>
						}
					</li>
				))}
			</ul>

			{isOwner &&
				<form className='flex flex-wrap items-center gap-2' onSubmit={(event) => {
					event.preventDefault();
					void run(() => addPageManager(pageId, handle), () => { setHandle(''); router.refresh(); });
				}}>
					<input value={handle} onChange={(event) => setHandle(event.target.value)} placeholder='Member handle' aria-label='Member handle' className='max-w-xs'/>
					<button type='submit' disabled={isBusy || !handle.trim()} className='rounded-full bg-orange px-3.5 py-1.5 text-sm text-white cursor-pointer disabled:opacity-50'>Add manager</button>
				</form>
			}

			{error && <p className='text-sm text-rose-500'>{error}</p>}

			{isOwner &&
				<div className='border-t border-lvartsmusic-border pt-4'>
					<button type='button' disabled={isBusy} className='text-sm font-semibold text-rose-500' onClick={() => run(() => deletePage(pageId), () => router.push('/pages'),
						`Delete ${pageName}? Its pictures are removed too. This can't be undone.`)}>
						Delete this page
					</button>
				</div>
			}
		</div>
	);
}
