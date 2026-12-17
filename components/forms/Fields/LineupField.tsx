'use client'

import { useEffect, useState } from 'react';
import { BiX } from 'react-icons/bi';
import { suggestLineupPages } from '@/app/actions/search';
import { MAX_LINEUP } from '@/lib/pages/lineup';
import type { PageResult } from '@/lib/searchPages';

// An act already on the site has a pageId; a typed name becomes a placeholder page on save.
export type LineupFormEntry = { pageId?: number, name: string };

const SUGGEST_DELAY_MS = 250;

export default function LineupField(props: { value: LineupFormEntry[], onChange: (value: LineupFormEntry[]) => void }) {
	const { value, onChange } = props;
	const [query, setQuery] = useState('');
	const [suggestions, setSuggestions] = useState<PageResult[]>([]);
	const [isOpen, setIsOpen] = useState(false);
	const isFull = value.length >= MAX_LINEUP;
	const term = query.trim();

	useEffect(() => {
		if (!term) {
			setSuggestions([]);
			return;
		}
		// Ignore the answer if the host kept typing.
		let isCurrent = true;
		const timer = setTimeout(async () => {
			try {
				const pages = await suggestLineupPages(term);
				if (isCurrent) setSuggestions(pages);
			} catch (error) {
				console.error('Could not search for acts', error);
			}
		}, SUGGEST_DELAY_MS);
		return () => {
			isCurrent = false;
			clearTimeout(timer);
		};
	}, [term]);

	const add = (entry: LineupFormEntry) => {
		const isDuplicate = value.some((act) => entry.pageId ? act.pageId === entry.pageId : !act.pageId && act.name.toLowerCase() === entry.name.toLowerCase());
		if (!isDuplicate && !isFull) onChange([...value, entry]);
		setQuery('');
		setIsOpen(false);
	};

	const remove = (index: number) => onChange(value.filter((_, position) => position !== index));

	const exactMatch = suggestions.some((page) => page.name.toLowerCase() === term.toLowerCase());

	return (
		<div className='px-3'>
			<div className='mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500'>Lineup</div>
			{value.length > 0 &&
				<ol className='mb-2 flex flex-wrap gap-2'>
					{value.map((act, index) => (
						<li key={act.pageId ?? `new-${act.name}`} className='flex items-center gap-1 rounded-full bg-gray-100 py-1 pl-3 pr-1 text-sm text-gray-800'>
							{act.name}
							{!act.pageId && <span className='text-xs text-gray-500'>(new)</span>}
							<button type='button' onClick={() => remove(index)} aria-label={`Remove ${act.name}`} className='rounded-full p-0.5 hover:bg-gray-200 cursor-pointer'>
								<BiX/>
							</button>
						</li>
					))}
				</ol>
			}
			{!isFull &&
				<div className='relative'>
					<input
						type='text'
						value={query}
						placeholder='Search bands and artists, or type a new name'
						autoComplete='off'
						onChange={(event) => {
							setQuery(event.target.value);
							setIsOpen(true);
						}}
						onFocus={() => setIsOpen(true)}
						onBlur={() => window.setTimeout(() => setIsOpen(false), 150)}
						onKeyDown={(event) => {
							// Enter adds the typed name instead of submitting the post.
							if (event.key === 'Enter') {
								event.preventDefault();
								if (term) add({ name: term });
							}
						}}
					/>
					{isOpen && term &&
						<div className='absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg'>
							{suggestions.map((page) => (
								<button key={page.id} type='button' onMouseDown={(event) => event.preventDefault()} onClick={() => add({ pageId: page.id, name: page.name })}
									className='block w-full px-3 py-2 text-left text-sm text-gray-900 hover:bg-orange/10'>
									<span className='font-semibold'>{page.name}</span> <span className='text-xs text-gray-500'>@{page.handle}</span>
								</button>
							))}
							{!exactMatch &&
								<button type='button' onMouseDown={(event) => event.preventDefault()} onClick={() => add({ name: term })}
									className='block w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-orange/10'>
									Add &ldquo;{term}&rdquo; as a new act
								</button>
							}
						</div>
					}
				</div>
			}
			<p className='mt-1 text-xs text-gray-500'>Up to {MAX_LINEUP} acts, in billing order. A new act gets a page its members can claim.</p>
		</div>
	);
}
