'use client'

import { redirect } from "next/navigation";
import { useEffect, useState } from "react";
import imageUrl from '@/constants/imageUrl';
import { BiEdit, BiArrowBack } from "react-icons/bi";
import type SidebarProfile from '@/lib/models/sidebarProfile';
import User from "@/lib/models/user";
import createDOMPurify from "dompurify";
import { useFollowsStore } from '@/stores/follows-store';
import Avatar from '@/components/shared/Avatar';
import SignOut from '@/components/auth/buttons/SignOut';
import ReportButton from '@/components/PostUi/ReportButton';
import BlockButton from '@/components/PostUi/BlockButton';
import PlanBadge from '@/components/shared/PlanBadge'

// The show flags are the home page profile widget's settings; everywhere else shows everything.
export default function Profile(props:{profile:SidebarProfile, user:User, getUpdatedProfile?:Function, theme?:'lvartsmusic', showBio?:boolean, showPostCount?:boolean, showLinks?:boolean}) {
	const { profile, user, showBio = true, showPostCount = true, showLinks = true } = props;
	const [biohtml, setBioHtml] = useState('');
	const avatarSrc = (profile && profile.userdir && profile.avatar) ?
		`${imageUrl}/${profile.userdir}/${profile.avatar}` :
		undefined

    const userfollowing = useFollowsStore((state) => state.following);
    const userfollowers = useFollowsStore((state) => state.followers);
    let followers = 0, following = 0;
    if (Object.hasOwn(profile, 'followerscount') && Object.hasOwn(profile, 'followingcount')) {
        followers = profile.followerscount;
        following = profile.followingcount;
    } else {
        following = userfollowing.length;
        followers = userfollowers.length;
    }

	useEffect(() => {
		if (!profile.biohtml) {
			setBioHtml('');
			return;
		}

		setBioHtml(createDOMPurify(window).sanitize(profile.biohtml));
	}, [profile.biohtml]);

	const isOwnProfile = Boolean(profile && user && user.userdetails && profile.id === user.userdetails.id);

    return (
        <div className="lvartsmusic-card w-full p-5">
            <div className="flex items-center justify-center gap-6">
                <div className="text-center">
                    <p className="text-lg font-extrabold text-lvartsmusic-foreground">{following || 0}</p>
                    <p className="text-xs text-lvartsmusic-muted">Following</p>
                </div>

                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                    <div className="absolute inset-0 rounded-full border border-lvartsmusic-accent/15" />
                    <div className="absolute inset-2 rounded-full border border-lvartsmusic-accent/30" />
                    <div className="absolute inset-4 rounded-full border-2 border-lvartsmusic-accent-highlight/50" />
                    <Avatar imageUrl={avatarSrc} displayName={profile?.displayname} handle={profile?.handle} size="lg" />
                </div>

                <div className="text-center">
                    <p className="text-lg font-extrabold text-lvartsmusic-foreground">{followers || 0}</p>
                    <p className="text-xs text-lvartsmusic-muted">Followers</p>
                </div>
            </div>

            <div className="mt-4 text-center">
                <p className="truncate text-base font-bold text-lvartsmusic-foreground">
                    {profile.displayname || (profile.handle ? `@${profile.handle}` : '')}
                </p>
                {(profile.planBadge || profile.foundingMember) &&
                    <div className="mt-1 flex justify-center gap-1">
                        {profile.planBadge && <PlanBadge badge={profile.planBadge} />}
                        {profile.foundingMember && <PlanBadge badge="founding" />}
                    </div>
                }
                {profile.handle &&
                    <p className="text-sm text-lvartsmusic-muted">@{profile.handle}</p>
                }
            </div>

            {showBio && biohtml &&
                <div className="mt-3 text-center text-sm text-lvartsmusic-muted" dangerouslySetInnerHTML={{ __html: biohtml }} />
            }

            {showPostCount &&
                <div className="mt-4 text-center text-sm text-lvartsmusic-muted">
                    <strong className="text-lvartsmusic-foreground">{profile.postcount || 0}</strong> posts
                </div>
            }

            {showLinks && profile.urls && profile.urls.length > 0 &&
                <div className="mt-6">
                    <h2 className="text-xs font-bold uppercase tracking-wide text-lvartsmusic-muted">Links</h2>
                    <div className="mt-2 space-y-1 text-center text-sm">
                        {profile.urls.map((url, index) => (
                            <div key={index}>
                                <a href={(url.url.match(/^https?:\/\//)) ? url.url : `https://${url.url}`} target='_blank' rel='noopener noreferrer' className='link'>
                                    {url.urlname || url.url}
                                </a>
                            </div>
                        ))}
                    </div>
                </div>
            }

            {!isOwnProfile && user?.userdetails?.id && profile.id &&
                <div className="flex flex-col items-center text-center">
                    <ReportButton target={{ userdetailsid: profile.id }} variant="text" />
                    <BlockButton key={profile.id} userdetailsid={profile.id} handle={profile.handle} isBlocked={profile.isBlocked} />
                </div>
            }

            {isOwnProfile &&
                <div>
                    <div>
                        <button onClick={() => redirect(`/profile`)} className="lvartsmusic-pill-outline mt-4 w-full">
                            <BiEdit className="inline" /> My Profile
                        </button>
                    </div>
                    <div>
                        <button onClick={() => redirect(`/settings`)} className="lvartsmusic-pill-outline mt-2 w-full">
                            Settings
                        </button>
                    </div>
                    <div>
                        <SignOut/>
                    </div>
                </div>
            }
        </div>
    )
}
