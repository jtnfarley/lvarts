export const GENRES = {
	rock: 'Rock',
	punk: 'Punk',
	metal: 'Metal',
	folk: 'Folk',
	country_americana: 'Country / Americana',
	jazz: 'Jazz',
	blues: 'Blues',
	hip_hop: 'Hip-hop',
	electronic: 'Electronic',
	classical: 'Classical',
	visual_art: 'Visual art',
	theatre: 'Theatre',
	comedy: 'Comedy',
	poetry_spoken_word: 'Poetry / Spoken word',
	film: 'Film',
	open_mic: 'Open mic',
} as const;

export type Genre = keyof typeof GENRES;

export const isGenre = (value: unknown): value is Genre => typeof value === 'string' && Object.hasOwn(GENRES, value);
