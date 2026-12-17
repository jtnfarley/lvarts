'use server'

import { isLoggedIn } from '@/app/data/currentUser';
import { searchProfiles, type ProfileResult } from '@/lib/searchProfiles';
import { searchPages, type PageResult } from '@/lib/searchPages';

const SUGGESTION_LIMIT = 5;
const PAGE_SUGGESTION_LIMIT = 3;
const MAX_QUERY_LENGTH = 100;

export const suggestProfiles = async (query: string): Promise<ProfileResult[]> => {
    if (!(await isLoggedIn())) {
        return [];
    }

    return searchProfiles(query.slice(0, MAX_QUERY_LENGTH), SUGGESTION_LIMIT);
};

export const suggestPages = async (query: string): Promise<PageResult[]> => {
    if (!(await isLoggedIn())) {
        return [];
    }

    return searchPages(query.slice(0, MAX_QUERY_LENGTH), PAGE_SUGGESTION_LIMIT);
};
