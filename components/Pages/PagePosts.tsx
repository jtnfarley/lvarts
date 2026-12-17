'use client'

import { APIProvider } from '@vis.gl/react-google-maps';
import PostUi from '@/components/PostUi/PostUi';
import type { FeedRow } from '@/lib/models/initFeedRow';
import type User from '@/lib/models/user';

// The page's latest posts. Event posts include a map, hence the Maps provider.
export default function PagePosts(props: { posts: FeedRow[], user: User, googleMapsApiKey: string }) {
	const { posts, user, googleMapsApiKey } = props;
	return (
		<APIProvider apiKey={googleMapsApiKey}>
			<div className='flex flex-col'>
				{posts.map((post) => <PostUi key={post.id} postData={post} user={user} googleMapsApiKey={googleMapsApiKey}/>)}
			</div>
		</APIProvider>
	);
}
