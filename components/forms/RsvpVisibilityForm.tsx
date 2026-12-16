'use client'

import { useState } from 'react';
import { setRsvpVisibility } from '@/app/actions/rsvp';
import { RSVP_VISIBILITIES, type RsvpVisibility } from '@/lib/events/rsvp';

export default function RsvpVisibilityForm(props: { visibility: RsvpVisibility }) {
	const [visibility, setVisibility] = useState(props.visibility);
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string>();

	const update = async (next: RsvpVisibility) => {
		const previous = visibility;
		setVisibility(next);
		setIsSaving(true);
		setError(undefined);
		try {
			const result = await setRsvpVisibility(next);
			if (!result.ok) {
				setVisibility(previous);
				setError(result.error);
			}
		} catch (saveError) {
			console.error('Saving RSVP visibility failed', saveError);
			setVisibility(previous);
			setError('We could not save your setting. Please try again.');
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<fieldset className='mt-3 flex flex-col gap-3'>
			<legend className='sr-only'>Who can see your plans</legend>
			{error && <p className='text-sm text-rose-500'>{error}</p>}
			{(Object.keys(RSVP_VISIBILITIES) as RsvpVisibility[]).map((key) => (
				<label key={key} className='flex items-center gap-3 text-sm'>
					<input type='radio' name='rsvp-visibility' className='h-4 w-4 accent-orange' checked={visibility === key} disabled={isSaving} onChange={() => update(key)}/>
					{RSVP_VISIBILITIES[key]}
				</label>
			))}
		</fieldset>
	);
}
