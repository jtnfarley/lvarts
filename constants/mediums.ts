export const MEDIUMS = {
	painting: 'Painting',
	photography: 'Photography',
	sculpture: 'Sculpture',
	printmaking: 'Printmaking',
	illustration: 'Illustration',
	mixed_media: 'Mixed media',
	other: 'Other',
} as const;

export type Medium = keyof typeof MEDIUMS;

export const isMedium = (value: unknown): value is Medium => typeof value === 'string' && Object.hasOwn(MEDIUMS, value);
