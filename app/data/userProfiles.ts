import type SidebarProfile from '@/lib/models/sidebarProfile'
import { prisma } from '@/prisma'
import { hasBlocked } from '@/lib/blocks'
import { isLoggedIn } from './currentUser'
import { loadPlanKey } from '@/lib/plans/quota'
import { PLANS } from '@/lib/plans/plans'
import { SHOW_MEMBERSHIPS } from '@/constants/features'

export const getSidebarProfile = async (handle:string): Promise<SidebarProfile | null> => {
    const profile = await prisma.userdetails.findFirst({
        where: {
            handle
        },
        select: {
            id: true,
            userid: true,
            handle: true,
            displayname: true,
            avatar: true,
            userdir: true,
            biohtml: true,
            biolexical: true,
            foundingmember: true
        }
    })

    if (!profile) return null;

    const postcount = await prisma.usertoposts.count({
        where: {
            userdetailsid: profile.id
        }
    })

    const followingcount = await prisma.followers.count({
        where: {
            userdetailsid: profile.id
        }
    })

    const followerscount = await prisma.followers.count({
        where: {
            followinguserdetailsid: profile.id
        }
    })

    const urls = await prisma.userdetailsurls.findMany({
        where: {
            userdetailsid: profile.id
        }
    })

    const viewerId = (await isLoggedIn())?.userdetails?.id
    const isBlocked = viewerId ? await hasBlocked(viewerId, profile.id) : false
    const planBadge = SHOW_MEMBERSHIPS ? PLANS[await loadPlanKey(profile.id)].badge : null

    const { foundingmember, ...details } = profile

    return {
        ...details,
        foundingMember: SHOW_MEMBERSHIPS && foundingmember,
        isBlocked,
        planBadge,
        followers: [],
        following: [],
        postcount,
        followerscount,
        followingcount,
        urls: urls.map((url) => ({
            id: url.id,
            url: url.url,
            urlname: url.urlname ?? ''
        }))
    }
}
