'use client'

import Link from 'next/link';
import { useState } from 'react';
import { requestPageClaim } from '@/app/actions/pages';

// On a placeholder page: a member of the act asks an admin to make them its owner.
export default function ClaimPageButton(props: { pageId: number, signedIn: boolean }) {
	const [isOpen, setIsOpen] = useState(false);
	const [message, setMessage] = useState('');
	const [isSending, setIsSending] = useState(false);
	const [isSent, setIsSent] = useState(false);
	const [error, setError] = useState<string>();

	if (!props.signedIn) return <Link href='/' className='text-sm font-semibold text-blue-600 dark:text-blue-400'>Sign in to claim this page</Link>;
	if (isSent) return <p className='text-sm'>Thanks. An admin will review your claim. Once it is approved, the page shows up under Your Pages.</p>;
	if (!isOpen) return <button type='button' onClick={() => setIsOpen(true)} className='w-fit text-sm font-semibold text-blue-600 cursor-pointer dark:text-blue-400'>Is this you? Claim this page</button>;

	const send = async () => {
		setIsSending(true);
		setError(undefined);
		try {
			const result = await requestPageClaim(props.pageId, message);
			if (result.ok) setIsSent(true);
			else setError(result.error);
		} catch (sendError) {
			console.error('Claiming the page failed', sendError);
			setError('We could not send your claim. Please try again.');
		} finally {
			setIsSending(false);
		}
	};

	return (
		<div className='flex flex-col gap-2'>
			<label className='text-sm'>
				How are you connected to this act? (helps the admin check)
				<textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={3} className='mt-1 w-full rounded-xl border border-gray-300 px-3 py-2'/>
			</label>
			{error && <p className='text-sm text-rose-500'>{error}</p>}
			<div className='flex gap-2'>
				<button type='button' onClick={send} disabled={isSending} className='rounded-full bg-orange px-4 py-1.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50'>Send claim</button>
				<button type='button' onClick={() => setIsOpen(false)} disabled={isSending} className='rounded-full px-4 py-1.5 text-sm cursor-pointer'>Cancel</button>
			</div>
		</div>
	);
}
