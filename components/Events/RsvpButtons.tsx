'use client'

import Link from 'next/link';
import { useState } from 'react';
import { BiCheckCircle, BiStar } from 'react-icons/bi';
import { setRsvp } from '@/app/actions/rsvp';
import Avatar from '@/components/shared/Avatar';
import imageUrl from '@/constants/imageUrl';
import type { RsvpPerson, RsvpStatus, RsvpSummary } from '@/lib/events/rsvp';
import RsvpListDialog from './RsvpListDialog';

const LABELS: Record<RsvpStatus, string> = { going: 'Going', interested: 'Interested' };
const ICONS = { going: BiCheckCircle, interested: BiStar };

export const avatarUrl = (person: RsvpPerson) =>
	person.userdir && person.avatar ? `${imageUrl}/${person.userdir}/${person.avatar}` : null;

// Going / Interested toggles with counts. Past events show the counts only; signed-out
// visitors see the counts and the buttons lead to sign-in.
export default function RsvpButtons(props: { eventId: number, eventDate: Date | null, summary: RsvpSummary, signedIn: boolean }) {
	const { eventId, eventDate, summary, signedIn } = props;
	const [counts, setCounts] = useState({ going: summary.going, interested: summary.interested });
	const [mine, setMine] = useState<RsvpStatus | null>(summary.mine);
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string>();
	const [listStatus, setListStatus] = useState<RsvpStatus>();
	const isOver = !eventDate || new Date(eventDate) <= new Date();

	const toggle = async (status: RsvpStatus) => {
		const previous = { counts, mine };
		const next = mine === status ? null : status;
		// Optimistic: move this person's mark, then take the server's numbers.
		setCounts((current) => ({
			going: current.going + (next === 'going' ? 1 : 0) - (mine === 'going' ? 1 : 0),
			interested: current.interested + (next === 'interested' ? 1 : 0) - (mine === 'interested' ? 1 : 0),
		}));
		setMine(next);
		setIsSaving(true);
		setError(undefined);
		try {
			const result = await setRsvp(eventId, next);
			if (result.ok) {
				setCounts({ going: result.going, interested: result.interested });
				setMine(result.mine);
			} else {
				setCounts(previous.counts);
				setMine(previous.mine);
				setError(result.error);
			}
		} catch (saveError) {
			console.error('Saving RSVP failed', saveError);
			setCounts(previous.counts);
			setMine(previous.mine);
			setError('We could not save that. Please try again.');
		} finally {
			setIsSaving(false);
		}
	};

	const buttonClass = (status: RsvpStatus) =>
		`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors disabled:opacity-60 ${mine === status
			? 'border-lvartsmusic-accent bg-lvartsmusic-accent text-lvartsmusic-accent-foreground'
			: 'border-lvartsmusic-border hover:bg-black/5 dark:hover:bg-white/10'}`;

	return (
		<div className='flex flex-col gap-2'>
			{!isOver &&
				<div className='flex flex-wrap gap-2'>
					{(['going', 'interested'] as const).map((status) => {
						const Icon = ICONS[status];
						return signedIn ? (
							<button key={status} type='button' aria-pressed={mine === status} disabled={isSaving} onClick={() => toggle(status)} className={buttonClass(status)}>
								<Icon/> {LABELS[status]}
							</button>
						) : (
							<Link key={status} href='/' title='Sign in to mark this event' className={buttonClass(status)}>
								<Icon/> {LABELS[status]}
							</Link>
						);
					})}
				</div>
			}
			<div className='flex flex-wrap items-center gap-3 text-xs text-lvartsmusic-muted'>
				{summary.friends.length > 0 &&
					<span className='flex -space-x-2' title='People you follow who are going'>
						{summary.friends.map((friend) => (
							<Avatar key={friend.handle} imageUrl={avatarUrl(friend)} displayName={friend.displayname} handle={friend.handle} size='sm' className='h-6 w-6 ring-2 ring-lvartsmusic-background'/>
						))}
					</span>
				}
				{(['going', 'interested'] as const).map((status) => counts[status] > 0 && (
					<button key={status} type='button' onClick={() => setListStatus(status)} className='hover:underline'>
						{counts[status]} {isOver && status === 'going' ? 'went' : status}
					</button>
				))}
			</div>
			{error && <p className='text-xs text-rose-500'>{error}</p>}
			{listStatus && <RsvpListDialog eventId={eventId} status={listStatus} onClose={() => setListStatus(undefined)}/>}
		</div>
	);
}
