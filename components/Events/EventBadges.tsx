import { genreLabels, priceAndAgeBadges } from '@/lib/events/eventFields';
import type { FeedRow } from '@/lib/models/initFeedRow';

// Price, age policy, genres and the ticket link. Renders nothing for events that have none.
export default function EventBadges(props: { post: FeedRow, className?: string }) {
	const { post, className = '' } = props;
	const badges = priceAndAgeBadges(post);
	const genres = genreLabels(post.genres);
	if (!badges.length && !genres.length && !post.ticketurl) return null;

	return (
		<div className={`flex flex-wrap items-center gap-2 text-xs ${className}`}>
			{badges.map((badge) => (
				<span key={badge} className='rounded-full bg-lvartsmusic-accent-highlight px-3 py-1 font-bold text-black'>{badge}</span>
			))}
			{genres.map((genre) => (
				<span key={genre} className='rounded-full border border-lvartsmusic-border px-3 py-1'>{genre}</span>
			))}
			{post.ticketurl &&
				<a href={post.ticketurl} target='_blank' rel='noopener noreferrer' className='font-semibold text-blue-600 dark:text-blue-400'>
					Tickets
				</a>
			}
		</div>
	);
}
