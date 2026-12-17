'use client'

import User from '@/lib/models/user';
import { FeedRow } from '@/lib/models/initFeedRow';

import LikePost from './LikePost';
import DeletePost from './DeletePost';
import EditPost from './EditPost';
import BoostPost from './BoostPost';
import CommentButton from './CommentButton';
import ReportButton from './ReportButton';

export default function PostActions(props:{postData:FeedRow, user:User, currentUserPost:boolean}) {
	const post = props.postData;
	const user = props.user;
	const currentUserPost = props.currentUserPost;

    return (
		<div className='flex items-center justify-between'>
			<div className='flex items-center gap-6'>
				<LikePost postData={post} user={user} currentUserPost={currentUserPost}/>
				<CommentButton postData={post} signedIn={Boolean(user?.userdetails?.id)}/>
			</div>
			{
				currentUserPost &&
					<div className='flex items-center gap-1'>
						<EditPost postData={post}/>
						{/* {!post.privatepost && <BoostPost postData={post}/>} */}
						<DeletePost postData={post}/>
					</div>
			}
			{!currentUserPost && user?.userdetails?.id &&
				<ReportButton target={{postid: post.id}} variant='icon'/>
			}
		</div>
    )
}
