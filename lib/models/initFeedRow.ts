import type { RsvpSummary } from '@/lib/events/rsvp'
import type { LineupEntry } from '@/lib/pages/lineup'

export interface FeedRow {
    id: number
    content: string | null
    lexical: string | null
    createdat: Date
    updatedat: Date
    edited: boolean | null
    posttype: string
    posttypes: {
        posttype: string
    }
    privatepost: boolean | null
    isboosted: boolean
    parentPostId: number | null
    userdetails: {
        id: number
        userid: number
        displayname: string | null
        userdir: string | null
        avatar: string | null
        handle: string | null
        biohtml: string | null
        biolexical: string | null
    }
    // Set when the post was made as a page; userdetails is still the member who wrote it.
    page: {
        id: number
        handle: string
        name: string
        avatar: string | null
        verified: boolean
    } | null
    eventid: number | null
    eventname: string | null
    eventdate: Date | null
    venueid: number | null
    venuename: string | null
    address: string | null
    city: string | null
    state: string | null
    zipcode: string | null
    pricetype: string | null
    pricemin: number | null
    pricemax: number | null
    ticketurl: string | null
    soldout: boolean | null
    agepolicy: string | null
    genres: string[] | null
    // Event posts only: the acts in billing order, the venue's page if one is linked, and
    // whether the viewer follows any of the acts.
    lineup: LineupEntry[] | null
    venuepage: { handle: string, name: string } | null
    followedplaying: boolean
    // Only on event posts with an event row.
    rsvp: RsvpSummary | null
    filetype: string | null
    filetypes: {
        filetype: string | null
    }
    postfile: string | null
    // Images after the first (postfile), in display order.
    extrafiles: string[]
    likes: number | null
    parentPost?: {
        postid: number
        userid: number
        displayName: string | null
    } | null
    comments: number | null
    audio: {
        id: number | null
        trackname: string | null
        artist: string | null
        album: string | null
        coverartfile: string | null
        releaseyear: number | null
    }
}
