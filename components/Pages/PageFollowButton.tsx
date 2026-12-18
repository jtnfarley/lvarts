'use client'

import Link from 'next/link';
import { useState } from 'react';
import { setPageFollow } from '@/app/actions/pages';

const followerLabel = (count: number) => `${count} ${count === 1 ? 'follower' : 'followers'}`;

// showFollowers false hides the count, e.g. in suggestion lists that don't load it.
export default function PageFollowButton(props: { pageId: number, signedIn: boolean, isFollowing: boolean, followers: number, showFollowers?: boolean }) {
	const { pageId, signedIn } = props;
	const [isFollowing, setIsFollowing] = useState(props.isFollowing);
	const [followers, setFollowers] = useState(props.followers);
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string>();
	const buttonClass = `rounded-full px-4 py-1.5 text-sm font-semibold ${isFollowing ? 'border border-orange text-orange' : 'bg-orange text-white'}`;

	const toggle = async () => {
		setIsSaving(true);
		setError(undefined);
		try {
			const result = await setPageFollow(pageId, !isFollowing);
			if (!result.ok) return setError(result.error);
			setFollowers(followers + (isFollowing ? -1 : 1));
			setIsFollowing(!isFollowing);
		} catch (followError) {
			console.error('Following the page failed', followError);
			setError('That did not work. Please try again.');
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className='flex items-center gap-3'>
			{signedIn
				? <button type='button' onClick={toggle} disabled={isSaving} aria-pressed={isFollowing} className={`${buttonClass} cursor-pointer disabled:opacity-50`}>{isFollowing ? 'Following' : 'Follow'}</button>
				: <Link href='/' title='Sign in to follow this page' className={buttonClass}>Follow</Link>
			}
			{props.showFollowers !== false && <span className='text-sm text-lvartsmusic-muted'>{followerLabel(followers)}</span>}
			{error && <span className='text-sm text-rose-500'>{error}</span>}
		</div>
	);
}
