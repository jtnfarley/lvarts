'use client'

import { useEffect, useState } from "react";
import Link from "next/link";
import UserCard from "@/components/Cards/UserCard";
import Avatar from "@/components/shared/Avatar";
import PageFollowButton from "@/components/Pages/PageFollowButton";
import imageUrl from '@/constants/imageUrl';
import { GENRES, isGenre } from "@/constants/genres";
import { isMedium, MEDIUMS } from "@/constants/mediums";
import { pickSuggestions } from "@/lib/dashboard/widgets/whoToFollow/pick";
import { isPageType, PAGE_TYPES, pageImageUrl } from "@/lib/pages/pageTypes";
import { shuffleArray } from "@/lib/utils";
import type { SuggestedPage, WhoToFollowConfig, WhoToFollowData } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import type UserDetails from "@/lib/models/userDetails";

const RESHUFFLE_MS = 30000;

// e.g. "Musician or band · Rock, Punk"
const pageLine = (page: SuggestedPage): string => {
	const type = isPageType(page.type) ? PAGE_TYPES[page.type] : 'Page';
	const tags = [
		...page.genres.filter(isGenre).map((genre) => GENRES[genre]),
		...page.mediums.filter(isMedium).map((medium) => MEDIUMS[medium]),
	];
	return tags.length ? `${type} · ${tags.slice(0, 2).join(', ')}` : type;
};

// The suggestion rows, reshuffled every 30 seconds. Shared by the widget and the fixed sidebar.
export default function WhoToFollowList({ data, config, viewer }: { data: WhoToFollowData; config: WhoToFollowConfig; viewer: User }) {
	const [people, setPeople] = useState<UserDetails[]>(data.people);
	const [pages, setPages] = useState<SuggestedPage[]>(data.pages);

	useEffect(() => {
		setPeople(data.people);
		setPages(data.pages);
		const interval = setInterval(() => {
			setPeople(shuffleArray([...data.people]));
			setPages(shuffleArray([...data.pages]));
		}, RESHUFFLE_MS);
		return () => clearInterval(interval);
	}, [data]);

	const rows = pickSuggestions(people, pages, config.suggest, config.count);

	if (!rows.length) {
		return <p className="px-4 py-3 text-sm text-lvartsmusic-muted">No suggestions right now.</p>;
	}

	return (
		<div className="flex w-full items-start justify-between gap-2 xl:block">
			{rows.map((row) => row.kind === 'person'
				? <UserCard
					key={`person-${row.person.id}`}
					currentUser={viewer}
					recUserId={row.person.id}
					displayname={row.person.displayname}
					handle={row.person.handle}
					avatar={row.person.userdir && row.person.avatar ? `${imageUrl}/${row.person.userdir}/${row.person.avatar}` : undefined}
					biohtml={row.person.biohtml}
				/>
				: <PageSuggestion key={`page-${row.page.id}`} page={row.page}/>
			)}
		</div>
	);
}

// Laid out like UserCard: just the avatar on narrow screens, a full row in the sidebar.
function PageSuggestion({ page }: { page: SuggestedPage }) {
	const avatar = pageImageUrl(page.id, page.avatar) ?? undefined;

	return (
		<article className="flex flex-1 basis-0 flex-col items-center gap-1 py-1 xl:flex-row xl:basis-auto xl:items-center xl:gap-3 xl:px-4 xl:py-3 xl:transition-colors xl:hover:bg-black/5 xl:dark:hover:bg-white/10">
			<Link href={`/p/${page.handle}`} className="flex flex-col items-center gap-1 xl:min-w-0 xl:flex-1 xl:flex-row xl:gap-3 xl:text-left" title={page.name}>
				<Avatar imageUrl={avatar} displayName={page.name} handle={page.handle} size="md" className="xl:hidden" />
				<Avatar imageUrl={avatar} displayName={page.name} handle={page.handle} size="sm" className="hidden xl:flex" />
				<div className="hidden min-w-0 flex-1 xl:block">
					<div className="truncate text-[15px] font-bold text-lvartsmusic-foreground">{page.name}</div>
					<div className="truncate text-sm text-lvartsmusic-muted">{pageLine(page)}</div>
				</div>
			</Link>
			<div className="hidden xl:block">
				<PageFollowButton pageId={page.id} signedIn isFollowing={false} followers={0} showFollowers={false}/>
			</div>
		</article>
	);
}
