import Link from 'next/link';
import { GENRES } from '@/constants/genres';
import type { EventFilters } from '@/lib/events/eventFilters';

const CHECKBOXES = [
	{ name: 'free', label: 'Free' },
	{ name: 'under20', label: 'Under $20' },
	{ name: 'allAges', label: 'All ages' },
] as const;

// A plain GET form, so filtered calendars have their own URL and work without script.
export default function EventFilterForm(props: { filters: EventFilters }) {
	const { filters } = props;
	const isFiltered = Object.values(filters).some(Boolean);

	return (
		// The key resets the inputs when the URL changes, e.g. after "Clear".
		<form key={JSON.stringify(filters)} action='/calendar' className='flex flex-wrap items-center gap-4 text-sm'>
			{CHECKBOXES.map(({ name, label }) => (
				<label key={name} className='flex items-center gap-1.5'>
					<input type='checkbox' name={name} value='1' defaultChecked={filters[name]}/>
					{label}
				</label>
			))}
			<select name='genre' defaultValue={filters.genre ?? ''} aria-label='Genre' className='rounded-full border border-lvartsmusic-border bg-lvartsmusic-background px-3 py-1'>
				<option value=''>All genres</option>
				{Object.entries(GENRES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
			</select>
			<button type='submit' className='rounded-full bg-lvartsmusic-accent px-3 py-1 font-semibold text-lvartsmusic-accent-foreground cursor-pointer'>
				Filter
			</button>
			{isFiltered && <Link href='/calendar'>Clear</Link>}
		</form>
	);
}
