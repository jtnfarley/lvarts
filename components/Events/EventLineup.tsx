import Link from 'next/link';
import type { FeedRow } from '@/lib/models/initFeedRow';

// Who is playing and the venue's page, for event posts and calendar cards. Renders nothing
// for events with neither.
export default function EventLineup(props: { post: FeedRow, className?: string }) {
	const { post, className = '' } = props;
	const lineup = post.lineup ?? [];
	if (!lineup.length && !post.venuepage) return null;

	return (
		<div className={`flex flex-col gap-2 text-sm ${className}`}>
			{post.followedplaying &&
				<span className='w-fit rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300'>Someone you follow is playing</span>
			}
			{lineup.length > 0 &&
				<div className='flex flex-wrap items-center gap-2'>
					{lineup.map((act) => (
						<Link key={act.id} href={`/p/${act.handle}`} className='rounded-full border border-lvartsmusic-border px-3 py-1 text-xs font-semibold hover:border-lvartsmusic-accent'>
							{act.name}
						</Link>
					))}
				</div>
			}
			{post.venuepage &&
				<div className='text-xs text-lvartsmusic-muted'>
					at <Link href={`/p/${post.venuepage.handle}`} className='font-semibold text-lvartsmusic-foreground hover:underline'>{post.venuepage.name}</Link>
				</div>
			}
		</div>
	);
}
