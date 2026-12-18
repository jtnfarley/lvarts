import type { SuggestedPage, SuggestKind, WhoToFollowData } from '@/lib/models/dashboard';
import type UserDetails from '@/lib/models/userDetails';

export type Suggestion = { kind: 'person'; person: UserDetails } | { kind: 'page'; page: SuggestedPage };

// The rows to show: count in all. "both" gives pages up to half and people the rest, and
// either side fills in when the other runs short.
export const pickSuggestions = (people: UserDetails[], pages: SuggestedPage[], suggest: SuggestKind, count: number): Suggestion[] => {
	const personRows = people.map((person): Suggestion => ({ kind: 'person', person }));
	const pageRows = pages.map((page): Suggestion => ({ kind: 'page', page }));

	if (suggest === 'people') return personRows.slice(0, count);
	if (suggest === 'pages') return pageRows.slice(0, count);

	const pageShare = Math.min(pageRows.length, Math.floor(count / 2));
	const peopleShown = Math.min(personRows.length, count - pageShare);
	const pagesShown = Math.min(pageRows.length, count - peopleShown);
	return [...personRows.slice(0, peopleShown), ...pageRows.slice(0, pagesShown)];
};

// With no one new to suggest, the card is hidden rather than shown empty.
export const hasSuggestions = (data: WhoToFollowData): boolean => data.people.length > 0 || data.pages.length > 0;
