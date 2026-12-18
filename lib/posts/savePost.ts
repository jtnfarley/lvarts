import { after } from 'next/server';
import { prisma } from '@/prisma';
import { pushPostActivity } from '@/lib/push';
import { notifyMentionedUsers } from '@/app/data/postMentions';
import { parsePostFiles } from '@/lib/posts/postImages';
import type { EventFieldValues } from '@/lib/events/eventFields';
import { loadEventSnapshot, recordEventChanges, recordLineupChange } from '@/lib/events/eventChangeStore';

// Trusted: saves a post for whichever author the caller names, with NO authorization.
// Only server code that has already decided who the author is (the AI bots, the event
// importer, the guarded savePost action) may call this. It must never be exported from a
// 'use server' file, because every export of one is callable by any browser.
export const saveTrustedPost = async (postData:any) => {
    const {
        id,
        content, 
        lexical, 
        userdetailsid, 
        posttype, 
        postfile, 
        postfiles,
        postfiletype, 
        isgalleryfile,
        parentPostId, 
        edited,
        eventname,
        eventdate,  
        privatepost, 
        venuename,
        address,
        trackname,
        artist,
        album,
        releaseyear,
        coverartfile,
        addToRadio
    } = postData

    let {venueid, eventid} = postData

    // Checked by the guarded savePost. The bots and the importer leave it out, which keeps
    // whatever page an edited post already has.
    const pageid: number | null | undefined = postData.pageid

    // Page ids in billing order, resolved by the guarded savePost; left out, the lineup stays.
    const lineupPageIds: number[] | undefined = postData.lineupPageIds

    // Already validated by the caller; the bots and the importer leave it out.
    const eventfields: EventFieldValues | undefined = postData.eventfields

    // `postfiles` is the ordered image list from the post form. Bots and the importer
    // still pass a single `postfile`.
    const images = postfiles === undefined ? undefined : parsePostFiles(postfiles)

    const date = new Date()
    const createdat = date
    const updatedat = date

    let posttypeid = 1;
    
    const postTypeQuery = await prisma.posttypes.findFirst({
        where: {
            posttype
        },
        select: {
            id: true
        }
    })

    if ((posttype && posttype === 'event') || (posttypeid && posttypeid === 3)) {
        if (!venueid && venuename) {
            const vid = await saveVenue({
                venuename,
                address
            });

            if (vid) {
                venueid = vid.id
            }
        }

        // A venue picked from search keeps its own address, so the one typed in the form
        // is only used to fill in a venue that has none.
        if (venueid && address) {
            await prisma.venues.updateMany({
                where: { id: venueid, OR: [{ address: null }, { address: '' }] },
                data: { address },
            })
        }

        if (venueid) {
            eventid = await saveEvent({
                eventdate,
                eventname,
                venueid,
                eventid,
                eventfields,
            })
        }

        if (eventid && lineupPageIds) {
            await saveLineup(eventid, lineupPageIds)
        }
    }

    const cover: string | null | undefined = images ? images.cover : postfile

    let postfiletypeid;
    if (cover && postfiletype) {
        postfiletypeid = await prisma.filetypes.findFirst({
            where:{
                filetype: postfiletype
            }
        })
    }

    if (postTypeQuery?.id) posttypeid = postTypeQuery.id;

    const postDataCreate = {
        content,
        lexical: lexical ?? null,
        posttypeid,
        edited, 
        createdat,
        updatedat,
        privatepost,
        eventid: (eventid) ? eventid : null,
        postfiletypeid: (postfiletypeid?.id) ? postfiletypeid.id : null,
        postfile: cover,
        isgalleryfile,
        ...(pageid !== undefined && { pageid })
    }

    let post;
    if (id) {
        post = await prisma.posts.update({
            where: {
                id
            },
            data: postDataCreate,
        })
    } else {
        post = await prisma.posts.create({
            data: postDataCreate,
        })
    }

    if (post && post.id) {
        // A new post with no extra images has nothing to write.
        if (images && (id || images.extras.length)) {
            await prisma.$transaction([
                prisma.postimages.deleteMany({ where: { postid: post.id } }),
                prisma.postimages.createMany({
                    data: images.extras.map((filename, index) => ({ postid: post.id, filename, position: index + 1 })),
                }),
            ])
        }

        await prisma.usertoposts.create({
            data: {
                postid: post.id,
                userdetailsid
            },
        })

        if (trackname && postfile) { //assume this is an audiotrack
            const audiotrack = await prisma.audiotracks.create({
                data: {
                    postid: post.id,
                    trackname,
                    album,
                    artist,
                    releaseyear: Number.parseInt(releaseyear),
                    coverartfile: coverartfile?.name || undefined
                }
            })

            if (audiotrack?.id && addToRadio) {
                const azuracastid = await addToPlaylist(postfile);

                await prisma.audiotracks.update({
                data: {
                    azuracastid
                },
                where: {
                    id: audiotrack.id
                }
            })
            }
        }

        if (posttype === 'comment' && parentPostId) {
            await prisma.commentstopost.create({
                data: {
                    postid: Number.parseInt(parentPostId),
                    commentpostid: post.id
                }
            })

            await notifyParentPostAuthor(Number.parseInt(parentPostId), userdetailsid);
        }

        // A post waiting for review (e.g. a zine submission) stays quiet until it is public.
        if (!privatepost) {
            await notifyMentionedUsers({
                postid: post.id,
                authorUserDetailsId: userdetailsid,
                lexical
            })
        }
    }
    
    return post
}

const notifyParentPostAuthor = async (postid:number, senderuserdetailsid:number) => {
    const postAuthor = await prisma.$queryRaw<Array<{ userdetailsid: number }>>`
        select userdetailsid
        from usertoposts
        where postid = ${postid}
    `

    if (postAuthor && postAuthor.length) {
        const notificationid = await prisma.notifications.create({
            data: {
                notificationtypeid: 2,
                createdat: new Date(),
                postid
            }
        })

        if (notificationid && notificationid.id) {
            await prisma.userstonotifications.create({
                data: {
                    notificationid: notificationid.id,
                    senderuserdetailsid,
                    receiveruserdetailsid: postAuthor[0].userdetailsid
                }
            })

            after(() => pushPostActivity(postAuthor[0].userdetailsid, senderuserdetailsid, postid, 'commented on your post'))
        }
    }
}


const saveVenue = async (venueData:{venuename: string, address?: string}) => {
    const {venuename, address} = venueData;

    return await prisma.venues.create({
        data: {
            venuename, 
            address: address ?? null
        }
    })
}

const saveLineup = async (eventid:number, pageIds:number[]) => {
    const before = await prisma.eventlineup.findMany({ where: { eventid }, select: { pageid: true } })
    await prisma.$transaction([
        prisma.eventlineup.deleteMany({ where: { eventid } }),
        prisma.eventlineup.createMany({ data: pageIds.map((pageid, index) => ({ eventid, pageid, position: index + 1 })) }),
    ])
    await recordLineupChange(eventid, before.map((row) => row.pageid), pageIds)
}

const saveEvent = async (eventData:{eventname:string, eventdate:Date, venueid:number, eventid?:number, eventfields?:EventFieldValues}) => {
    const {eventdate, eventname, venueid, eventfields} = eventData;

    let {eventid} = eventData;

    if (eventid) {
        // Compared after the update so people who marked the event see what changed (Heads up).
        const before = await loadEventSnapshot(eventid)
        await prisma.events.update({
            where: {
                id: eventid
            },
            data:{
                eventdate,
                eventname,
                venueid,
                ...eventfields
            }
        })
        await recordEventChanges(eventid, before)
    } else {
        const event = await prisma.events.create({
            data:{
                eventdate,
                eventname,
                venueid,
                ...eventfields
            }
        })

        if (event) eventid = event.id;
    }

    return eventid;
}


const addToPlaylist = async (filename:string):Promise<number | undefined> => {
    //here we're adding the audio track to the playlist
    const files = await fetch('https://a6.asurahosting.com/api/station/614/files',{
        headers: {
            'Authorization': `Bearer ${process.env.AZURACAST_API_KEY}`
        }
    })
    .then(res => res.json())
    .then(res2 => res2)
    .catch(err => console.log(err));

    if (files.length) {
        
        const file = files.find((item:any) => item.path === filename.toLowerCase())

        // The station may not have indexed the upload yet.
        if (file && !file.playlists?.length) {
            file.playlists = [{id: 6820}];
            // PHP requires "length" as float; JSON.stringify drops the decimal for whole numbers
            const body = JSON.stringify(file).replace(/"length":(\d+)(?=[,}])/g, '"length":$1.0');
            
            await fetch(`https://a6.asurahosting.com/api/station/614/file/${file.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${process.env.AZURACAST_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body
            })
            .then(res => res.json())
            .then(res2 => res2)
            .catch(err => console.log(err));

            return file.id;
        }
    }

    return;
}

