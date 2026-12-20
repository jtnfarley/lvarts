'use client'

import { useState } from 'react';
import { requestHardshipPlan } from '@/app/actions/hardship';
import { PLANS } from '@/lib/plans/plans';

const PLAN_CHOICES = (['supporter', 'artist', 'venue'] as const).map((key) => ({ key, name: PLANS[key].name }));

// "Can't afford a plan? Ask us." Shown on /settings/plan while the member has no open request.
export default function HardshipRequestForm() {
	const [plan, setPlan] = useState<string>('artist');
	const [message, setMessage] = useState('');
	const [state, setState] = useState<{ status: 'idle' | 'sending' | 'sent' } | { status: 'error'; error: string }>({ status: 'idle' });

	if (state.status === 'sent') {
		return <p className='text-sm'>Thanks. We&apos;ll look at your request and email you.</p>;
	}

	return (
		<form className='flex flex-col gap-2' onSubmit={async (event) => {
			event.preventDefault();
			setState({ status: 'sending' });
			try {
				const result = await requestHardshipPlan(plan, message);
				setState(result.ok ? { status: 'sent' } : { status: 'error', error: result.error });
			} catch (error) {
				console.error('Hardship request failed', error);
				setState({ status: 'error', error: 'Something went wrong. Please try again.' });
			}
		}}>
			<label className='text-sm'>
				Plan you need{' '}
				<select value={plan} onChange={(event) => setPlan(event.target.value)} className='rounded border px-2 py-1'>
					{PLAN_CHOICES.map((choice) => <option key={choice.key} value={choice.key}>{choice.name}</option>)}
				</select>
			</label>
			<textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={3}
				placeholder='A few words about what you make and why the price is a barrier (optional)' aria-label='Message' className='rounded border px-2 py-1 text-sm'/>
			<button type='submit' disabled={state.status === 'sending'} className='self-start rounded-full border border-lvartsmusic-border px-3.5 py-1.5 text-sm cursor-pointer disabled:opacity-50'>Send request</button>
			{state.status === 'error' && <p className='text-sm text-rose-500'>{state.error}</p>}
		</form>
	);
}
