import { prisma } from '@/prisma';
import { isLoggedIn } from '@/app/data/currentUser';
import imageUrl from '@/constants/imageUrl';
import { RADIO_FALLBACK_COVER } from '@/constants/radio';
import { RadioProvider, type RadioTrack } from './RadioProvider';
import RadioPlayer from './RadioPlayer';

const getAudioTrack = async (trackname:string):Promise<RadioTrack | null> => {
	'use server'

	const post = await prisma.posts.findFirst({
		include: {
			audiotracks: true,
			pages: { select: { handle: true } },
			usertoposts: {
				include: {
					userdetails:true
				}
			}
		},
		where: {
			postfile: {
				equals: `${trackname}.mp3`,
				mode: 'insensitive'
			}
		},
		orderBy: {
			id: 'desc'
		}
	})

	const audiotrack = post?.audiotracks[0];
	if (!post || !audiotrack) return null;

	const author = post.usertoposts[0]?.userdetails;
	const userdir = author?.userdir;
	const viewerId = (await isLoggedIn())?.userdetails?.id;
	// A track posted as a page credits the page; otherwise the member who uploaded it.
	const memberHref = author?.handle ? `/user/${author.handle}` : null;
	const artistHref = post.pages ? `/p/${post.pages.handle}` : memberHref;
	const liked = viewerId
		? Boolean(await prisma.postlikes.findFirst({ where: { postid: post.id, userdetailsid: viewerId }, select: { id: true } }))
		: null;

	return {
		postId: post.id,
		trackname: audiotrack.trackname ?? trackname,
		artist: audiotrack.artist ?? '',
		album: audiotrack.album,
		releaseyear: audiotrack.releaseyear,
		coverUrl: audiotrack.coverartfile && userdir
			? `${imageUrl}/${userdir}/${audiotrack.coverartfile}`
			: RADIO_FALLBACK_COVER,
		artistHref,
		liked,
		isOwnTrack: viewerId !== undefined && viewerId === author?.id,
	};
}

export default async function Radio({ children }: Readonly<{ children: React.ReactNode }>) {
	const user = await isLoggedIn();

	return (
		<RadioProvider getAudioTrack={getAudioTrack}>
			{children}
			<RadioPlayer hasBottomNav={Boolean(user)}/>
		</RadioProvider>
	)
}
