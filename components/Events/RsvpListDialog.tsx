'use client'

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getRsvpList, type RsvpList } from '@/app/data/rsvps';
import Avatar from '@/components/shared/Avatar';
import type { RsvpStatus } from '@/lib/events/rsvp';
import { avatarUrl } from './RsvpButtons';

const TITLES: Record<RsvpStatus, string> = { going: 'Going', interested: 'Interested' };

// Who marked the event, limited by each member's visibility setting on the server.
export default function RsvpListDialog(props: { eventId: number, status: RsvpStatus, onClose: () => void }) {
	const { eventId, status, onClose } = props;
	const [list, setList] = useState<RsvpList>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		let isCurrent = true;
		getRsvpList(eventId, status)
			.then((result) => { if (isCurrent) setList(result); })
			.catch((loadError) => {
				console.error('Loading RSVP list failed', loadError);
				if (isCurrent) setError('We could not load this list.');
			});
		return () => { isCurrent = false; };
	}, [eventId, status]);

	useEffect(() => {
		const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
		window.addEventListener('keydown', closeOnEscape);
		return () => window.removeEventListener('keydown', closeOnEscape);
	}, [onClose]);

	// A portal, so a card's overflow or transform can't clip the overlay.
	return createPortal(
		<div className='fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4' onClick={onClose}>
			<div role='dialog' aria-modal='true' aria-labelledby='rsvp-list-title' className='lvartsmusic-card flex max-h-[80vh] w-full max-w-sm flex-col p-5' onClick={(event) => event.stopPropagation()}>
				<h2 id='rsvp-list-title' className='mb-3 text-lg font-semibold'>{TITLES[status]}</h2>
				<div className='overflow-y-auto'>
					{error && <p className='text-sm text-rose-500'>{error}</p>}
					{!list && !error && <p className='text-sm text-lvartsmusic-muted'>Loading…</p>}
					{list &&
						<ul className='flex flex-col gap-3'>
							{list.people.map((person) => (
								<li key={person.handle}>
									<Link href={`/user/${person.handle}`} className='flex items-center gap-3'>
										<Avatar imageUrl={avatarUrl(person)} displayName={person.displayname} handle={person.handle} size='sm'/>
										<span className='min-w-0'>
											<span className='block truncate font-semibold'>{person.displayname ?? person.handle}</span>
											<span className='block truncate text-xs text-lvartsmusic-muted'>@{person.handle}</span>
										</span>
									</Link>
								</li>
							))}
						</ul>
					}
					{list && list.hidden > 0 &&
						<p className='mt-3 text-sm text-lvartsmusic-muted'>
							{list.people.length ? 'And ' : ''}{list.hidden} {list.hidden === 1 ? 'person' : 'people'} you can&apos;t see because of their privacy settings.
						</p>
					}
				</div>
				<button type='button' onClick={onClose} className='mt-4 self-end rounded-full bg-orange px-3.5 py-1.5 text-sm text-white cursor-pointer'>Close</button>
			</div>
		</div>,
		document.body
	);
}
