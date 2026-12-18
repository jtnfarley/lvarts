import type { PlanBadge } from '@/lib/models/plans'

export default interface SidebarProfile {
    id: number
    userid: number
    handle?: string | null
    displayname?: string | null
    avatar?: string | null
    userdir?: string | null
    followers: string[]
    following: string[]
    biohtml?: string | null
    biolexical?: string | null
    postcount: number
    followerscount: number
    followingcount: number
    // The member's paid plan badge, when they have one.
    planBadge?: PlanBadge | null
    // Whether the logged-in viewer has blocked this user.
    isBlocked?: boolean
    urls: {
        id?: number
        urlname: string
        url: string
    }[]
}
