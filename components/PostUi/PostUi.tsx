'use client'

import Link from 'next/link';
import { useEffect } from 'react';
import { useInView } from 'react-intersection-observer';
import User from '@/lib/models/user';

import PostHeader from './PostHeader';
import PostContent from './PostContent';
import PostActions from './PostActions';
import EventBadges from '../Events/EventBadges';
import EventLineup from '../Events/EventLineup';
import RsvpButtons from '../Events/RsvpButtons';
import { FeedRow } from '@/lib/models/initFeedRow';
import { recordBoostImpression } from '@/app/actions/boost';

export default function PostUi(props:{postData:FeedRow, user:User, googleMapsApiKey:string | undefined, trackImpressions?:boolean}) {
	const post = props.postData;
	const user = props.user;
	const currentUserParentPost = post.parentPost?.userid === user?.id;
	const currentUserPost = (post.userdetails.id === user?.userdetails?.id);
	const parentPostLabel = currentUserParentPost
		? 'your'
		: post.parentPost?.displayName
			? `${post.parentPost.displayName}'s`
			: "someone's";
	const { ref, inView } = useInView({ triggerOnce: true });

	useEffect(() => {
		if (inView && props.trackImpressions && post.isboosted) {
			recordBoostImpression(post.id);
		}
	}, [inView]);

    return (
		<div className='mb-4'>
			{post.posttype === 'comment' && post.parentPost &&
				<div className='pb-2 text-sm text-lvartsmusic-muted'>
					<Link href={`/post/${post.parentPost.postid}`}>commenting on {parentPostLabel} post</Link>
				</div>
			}
			<div
				ref={ref}
				key={post.id}
				className="lvartsmusic-card flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
			>
				<PostHeader postData={post} user={user} currentUserPost={currentUserPost}/>
				<PostContent post={post} googleMapsApiKey={props.googleMapsApiKey}/>
				{post.posttype === 'event' && <EventLineup post={post} className='px-4'/>}
				{post.posttype === 'event' && <EventBadges post={post} className='px-4'/>}
				{post.rsvp && post.eventid &&
					<div className='px-4'>
						<RsvpButtons eventId={post.eventid} eventDate={post.eventdate} summary={post.rsvp} signedIn={Boolean(user?.userdetails?.id)}/>
					</div>
				}
				<div className='grid grid-flow-col grid-rows-1 px-4 py-4'>
					<PostActions postData={post} user={user} currentUserPost={currentUserPost}/>
				</div>
			</div>
		</div>
    )
}
