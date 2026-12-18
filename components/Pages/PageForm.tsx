'use client'

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createPage, updatePage } from '@/app/actions/pages';
import { GENRES } from '@/constants/genres';
import { MEDIUMS } from '@/constants/mediums';
import { MAX_PAGE_TAGS, PAGE_LINKS, PAGE_TYPES, pageHandleBase, type PageLinkKey, type PageType } from '@/lib/pages/pageTypes';

export type PageFormValues = {
	type: PageType | '';
	name: string;
	homearea: string;
	bio: string;
	links: Partial<Record<PageLinkKey, string>>;
	genres: string[];
	mediums: string[];
	capacity: string;
	accessibility: string;
	parking: string;
	address: string;
};

export const emptyPageForm: PageFormValues = {
	type: '', name: '', homearea: '', bio: '', links: {}, genres: [], mediums: [], capacity: '', accessibility: '', parking: '', address: '',
};

const labelClass = 'mb-2 block text-sm font-semibold uppercase tracking-wide text-gray-500';
const Required = () => <span className='text-red-500' aria-hidden='true'> *</span>;

// Creates a page, or edits one when pageId and handle are given. The type and handle are fixed once created.
export default function PageForm(props: { pageId?: number, handle?: string, initial: PageFormValues }) {
	const { pageId } = props;
	const router = useRouter();
	const [values, setValues] = useState(props.initial);
	const [error, setError] = useState<string>();
	// The member's plan refused the page, so the error links to /pricing.
	const [upgrade, setUpgrade] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const isVisualArtist = values.type === 'visual_artist';
	const tagOptions: Record<string, string> = isVisualArtist ? MEDIUMS : GENRES;
	const tagField = isVisualArtist ? 'mediums' : 'genres';

	const set = <K extends keyof PageFormValues>(key: K, value: PageFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));

	const toggleTag = (tag: string) => {
		const selected = values[tagField];
		set(tagField, selected.includes(tag) ? selected.filter((item) => item !== tag) : [...selected, tag]);
	};

	const submit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!values.type) return setError('Choose what kind of page this is.');
		if (values.type === 'venue' && !values.address.trim()) return setError('Enter the venue’s address.');
		setIsSaving(true);
		setError(undefined);
		try {
			const result = pageId === undefined ? await createPage(values) : await updatePage(pageId, values);
			if (!result.ok) {
				setUpgrade(Boolean(result.upgrade));
				return setError(result.error);
			}
			router.push(`/p/${result.handle}`);
			router.refresh();
		} catch (saveError) {
			console.error('Saving page failed', saveError);
			setError('We could not save the page. Please try again.');
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<form onSubmit={submit} className='flex flex-col gap-4'>
			<div className='grid gap-4 md:grid-cols-2'>
				<label>
					<span className={labelClass}>Kind of page<Required/></span>
					<select value={values.type} disabled={pageId !== undefined} onChange={(event) => setValues({ ...values, type: event.target.value as PageType, genres: [], mediums: [] })} className='w-full rounded-xl border border-gray-300 px-3 py-2 disabled:opacity-60'>
						<option value=''>Choose one</option>
						{Object.entries(PAGE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
					</select>
				</label>
				<label>
					<span className={labelClass}>Name<Required/></span>
					<input value={values.name} onChange={(event) => set('name', event.target.value)} maxLength={100} placeholder='The Happy Accidents'/>
				</label>
				<div>
					<span className={labelClass}>Page address</span>
					<p className='py-2 text-sm'>/p/{props.handle ?? (values.name.trim() ? pageHandleBase(values.name) : 'your_page_name')}</p>
					<span className='block text-xs text-gray-500'>
						{props.handle ? 'This stays the same if you rename the page.' : 'Made from the name. A number is added if another member or page already uses it.'}
					</span>
				</div>
				<label>
					<span className={labelClass}>Home area</span>
					<input value={values.homearea} onChange={(event) => set('homearea', event.target.value)} maxLength={80} placeholder='Bethlehem'/>
				</label>
			</div>

			{values.type === 'venue' &&
				<label>
					<span className={labelClass}>Address<Required/></span>
					<input value={values.address} onChange={(event) => set('address', event.target.value)} maxLength={200} placeholder='123 Main St., Bethlehem, PA'/>
				</label>
			}

			<label>
				<span className={labelClass}>About</span>
				<textarea value={values.bio} onChange={(event) => set('bio', event.target.value)} maxLength={2000} rows={5} className='w-full rounded-xl border border-gray-300 px-3 py-2'/>
			</label>

			{values.type &&
				<div>
					<span className={labelClass}>{isVisualArtist ? 'Mediums' : 'Genres'} (up to {MAX_PAGE_TAGS})</span>
					<div className='flex flex-wrap gap-2'>
						{Object.entries(tagOptions).map(([tag, label]) => {
							const isSelected = values[tagField].includes(tag);
							return (
								<button key={tag} type='button' aria-pressed={isSelected} disabled={!isSelected && values[tagField].length >= MAX_PAGE_TAGS} onClick={() => toggleTag(tag)}
									className={`rounded-full px-3 py-1 text-sm font-medium cursor-pointer disabled:cursor-default disabled:opacity-40 ${isSelected ? 'bg-orange text-white' : 'bg-gray-100 text-gray-700'}`}>
									{label}
								</button>
							);
						})}
					</div>
				</div>
			}

			{values.type === 'venue' &&
				<div className='grid gap-4 md:grid-cols-3'>
					<label>
						<span className={labelClass}>Capacity</span>
						<input value={values.capacity} onChange={(event) => set('capacity', event.target.value)} inputMode='numeric' placeholder='150'/>
					</label>
					<label>
						<span className={labelClass}>Accessibility</span>
						<input value={values.accessibility} onChange={(event) => set('accessibility', event.target.value)} maxLength={500} placeholder='Step-free entrance'/>
					</label>
					<label>
						<span className={labelClass}>Parking</span>
						<input value={values.parking} onChange={(event) => set('parking', event.target.value)} maxLength={500} placeholder='Street parking'/>
					</label>
				</div>
			}

			<div>
				<span className={labelClass}>Links</span>
				<div className='grid gap-3 md:grid-cols-2'>
					{Object.entries(PAGE_LINKS).map(([key, label]) => (
						<label key={key} className='text-sm'>
							{label}
							<input value={values.links[key as PageLinkKey] ?? ''} onChange={(event) => set('links', { ...values.links, [key]: event.target.value })} inputMode='url' placeholder='https://'/>
						</label>
					))}
				</div>
			</div>

			{error && <div className='rounded border border-red-400 bg-red-100 px-3 py-2 text-sm text-red-700'>{error}{upgrade && <> <Link href='/pricing' className='underline'>See plans</Link></>}</div>}
			<button type='submit' disabled={isSaving} className='self-end rounded-full bg-orange px-4 py-1.5 font-semibold uppercase text-white cursor-pointer disabled:opacity-50'>
				{pageId === undefined ? 'Create page' : 'Save'}
			</button>
		</form>
	);
}
