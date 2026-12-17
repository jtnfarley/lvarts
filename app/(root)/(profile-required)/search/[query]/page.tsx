import {currentUser} from "@/app/data/currentUser";
import Search, { type SearchTab } from '@/components/Search';
import { searchPosts } from '@/app/data/posts';
import { searchProfiles } from '@/lib/searchProfiles';
import { searchPages } from '@/lib/searchPages';

// An explicit tab wins; otherwise the first tab that has results, posts first.
const chooseTab = (tab: string | undefined, posts: number, profiles: number, pages: number): SearchTab => {
    if (tab === 'posts' || tab === 'profiles' || tab === 'pages') return tab;
    if (posts) return 'posts';
    if (profiles) return 'profiles';
    if (pages) return 'pages';
    return 'posts';
};

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ query: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
    const user = await currentUser();

    const { query: encodedQuery } = await params;
    const { tab } = await searchParams;
    // A hand-typed URL like /search/100% is not valid percent-encoding; fall back to the raw text.
    let query = encodedQuery;
    try {
        query = decodeURIComponent(encodedQuery);
    } catch {
        // keep the raw text
    }

    const googleMapsApiKey = process.env.GOOGLE_MAPS;

    if (!googleMapsApiKey) {
        return null;
    }

    const [posts, profiles, pages] = await Promise.all([searchPosts(query), searchProfiles(query), searchPages(query)]);
    const activeTab = chooseTab(tab, posts.length, profiles.length, pages.length);

	return (
		<Search query={query} tab={activeTab} user={user} posts={posts} profiles={profiles} pages={pages} googleMapsApiKey={googleMapsApiKey} />
	);
}
