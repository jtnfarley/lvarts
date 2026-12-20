'use client'

import { SHOW_LINEUP } from '@/constants/features';
import { Controller, useForm, useWatch } from "react-hook-form";
import * as z from 'zod'
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";

import RTEditor from "./Fields/RichTextEditor/RTEditor";
import User from "@/lib/models/user";
import MediaUpload from "@/components/PostUi/MediaUpload"
import { Spinner } from "../layout/Spinner";
import AudioUploadLink from "../PostUi/AudioUploadLink";
import AddEventLink from "../PostUi/AddEventLink";
import EventFields from "./Fields/EventFields";
import EventDetailsFields from "./Fields/EventDetailsFields";
import LineupField from "./Fields/LineupField";
import { parseEventFields } from "@/lib/events/eventFields";
import { isEmptyPost } from "@/lib/posts/emptyPost";
import AudioFields from "./Fields/AudioFields";
import { FeedRow } from "@/lib/models/initFeedRow";
import { useFileUpload } from "./hooks/useFileUpload";
import { useVenueSearch } from "./hooks/useVenueSearch";
import { useAIIfy } from "./hooks/useAIIfy";
import PostTypeSelector from "./PostTypeSelector";
import ImageStrip from "./ImageStrip";
import { BiSolidMagicWand } from "react-icons/bi";
import { getMyPostingPages } from "@/app/actions/pages";
import { isQuotaError, quotaMessage, remainingMessage } from "@/lib/plans/quotaMessage";
import { getMyPostQuotas, type PostQuotas } from "@/app/actions/plans";
import Link from "next/link";

interface Props {
    savePost: Function,
    user: User,
    posttype?: string,
    edited?: boolean,
    post?: Partial<FeedRow>,
    onAudioFileSelected?: (selected: boolean) => void,
    addToRadio?: boolean,
    allowTypeSwitch?: boolean,
}

const PostValidation = z.object({
    userdetailsid: z.number(),
    posttype: z.string().optional(),
    edited: z.boolean().optional(),
    parentPostId: z.string().optional(),
    content: z.any().optional(),
    lexical: z.string().optional(),
    id: z.number().optional(),
    postfile: z.string().optional(),
    isgalleryfile: z.boolean().optional(),
    postfiletype: z.string().optional(),
    postfileObj: z.any().optional(),
    eventid: z.number().optional(),
    // null posts as the member; savePost keeps a page only if the member manages it.
    pageid: z.number().nullable().optional(),
    eventname: z.string().optional(),
    eventdate: z.date().nullable().optional(),
    venuename: z.string().optional(),
    address: z.string().optional(),
    // Set only by the venue search (no input), so it stays a number. If any field here fails,
    // zod skips the required-field checks below and the form stops with no message shown.
    venueid: z.number().optional(),
    // Prices are typed in dollars and sent as cents. parseEventFields checks all of these.
    pricetype: z.string().optional(),
    pricemindollars: z.string().optional(),
    pricemaxdollars: z.string().optional(),
    pricemin: z.number().nullable().optional(),
    pricemax: z.number().nullable().optional(),
    ticketurl: z.string().optional(),
    soldout: z.boolean().optional(),
    agepolicy: z.string().optional(),
    genres: z.array(z.string()).optional(),
    // Shown as chips; sent to savePost as { pageId } or { name } (parseLineup checks it).
    lineup: z.array(z.object({ pageId: z.number().optional(), name: z.string() })).optional(),
    trackname: z.string().optional(),
    artist: z.string().optional(),
    album: z.string().optional(),
    releaseyear: z.number().optional(),
    coverartfile: z.any().optional(),
    addToRadio: z.boolean().optional()
}).superRefine((data, ctx) => {
    if (data.posttype === 'audio') {
        if (!data.trackname?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Track title is required', path: ['trackname'] });
        }
        if (!data.artist?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Artist name is required', path: ['artist'] });
        }
    }
    if (data.posttype === 'event') {
        const required = [
            ['eventname', data.eventname?.trim(), 'Title is required'],
            ['eventdate', data.eventdate, 'Date and time are required'],
            ['venuename', data.venuename?.trim(), 'Venue is required'],
            ['address', data.address?.trim(), 'Map address is required'],
        ] as const;
        for (const [path, value, message] of required) {
            if (!value) ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: [path] });
        }
    }
});

const centsToDollars = (cents: number | null | undefined) => cents == null ? '' : String(cents / 100);

// Text that is not a number becomes NaN, which parseEventFields reports.
const dollarsToCents = (dollars: string | undefined) => dollars?.trim() ? Math.round(Number(dollars) * 100) : null;

const PostForm = ({ user, edited, savePost, post, onAudioFileSelected, addToRadio, allowTypeSwitch }: Props) => {
    const [clearEditor, setClearEditor] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [fileSelectedForRadio, setFileSelectedForRadio] = useState(false);
    const [internalAddToRadio, setInternalAddToRadio] = useState(addToRadio ?? false);
    const editorRef = useRef<any>(null);

    const resolvedPostType = post?.posttype ?? post?.posttypes?.posttype ?? 'post';
    const [activeType, setActiveType] = useState(resolvedPostType);
    const isScheduledPost = activeType === 'event';

    const parentPostId = post?.parentPostId !== undefined ? post.parentPostId?.toString() : undefined;

    const defaultValues = {
        // Keep the post's author when an admin edits it; savePost only honors this for admins.
        userdetailsid: post?.userdetails?.id ?? user.userdetails?.id,
        posttype: resolvedPostType,
        edited: edited ?? false,
        parentPostId,
        id: post?.id ?? undefined,
        content: post?.lexical ?? "",
        eventid: post?.eventid ?? undefined,
        pageid: post?.page?.id ?? null,
        eventname: post?.eventname ?? '',
        eventdate: post?.eventdate ?? undefined,
        venuename: post?.venuename ?? '',
        address: post?.address ?? '',
        venueid: post?.venueid ?? undefined,
        pricetype: post?.pricetype ?? '',
        pricemindollars: centsToDollars(post?.pricemin),
        pricemaxdollars: centsToDollars(post?.pricemax),
        ticketurl: post?.ticketurl ?? '',
        soldout: post?.soldout ?? false,
        agepolicy: post?.agepolicy ?? '',
        genres: post?.genres ?? [],
        lineup: (post?.lineup ?? []).map((act) => ({ pageId: act.id, name: act.name })),
        trackname: post?.audio?.trackname ?? undefined,
        artist: post?.audio?.artist ?? undefined,
        album: post?.audio?.album ?? undefined,
        releaseyear: post?.audio?.releaseyear ?? undefined,
        coverartfile: post?.audio?.coverartfile ?? undefined,
        addToRadio,
    };

    const { register, handleSubmit, setValue, getValues, control, reset, formState: { errors } } = useForm<z.infer<typeof PostValidation>>({
        resolver: zodResolver(PostValidation),
        defaultValues,
    });

    // The last save was refused by the member's plan, so the error gets a link to /pricing.
    const [quotaBlocked, setQuotaBlocked] = useState(false);
    const { tempFile, images, addImages, removeImage, moveImage, clearFiles, uploadError, setUploadError, setupTempFile, handleUpload } = useFileUpload(post, user, internalAddToRadio);

    const { setVenueQuery, venueSuggestions, isVenueSearchOpen, setIsVenueSearchOpen, isVenueSearching, selectVenue, resetVenueSearch } =
        useVenueSearch(isScheduledPost, post?.venuename ?? '', setValue);

    const { isAIIfied, showTones, setShowTones, boringAdjectives, aiIfy, resetPost } = useAIIfy(setIsSaving);

    // Pages the member can post as; comments are always posted as the member.
    const [postingPages, setPostingPages] = useState<{ id: number, name: string, type: string }[]>([]);
    useEffect(() => {
        if (parentPostId) return;
        let cancelled = false;
        getMyPostingPages()
            .then((pages) => { if (!cancelled) setPostingPages(pages); })
            .catch((error) => console.error('Could not load your pages', error));
        return () => { cancelled = true; };
    }, [parentPostId]);

    // How many audio, art and zine posts the plan has left, shown before the member starts.
    // Reloaded when they pick another page to post as, and after each save.
    const selectedPageId = useWatch({ control, name: 'pageid' });
    const isGallery = useWatch({ control, name: 'isgalleryfile' });
    const [quotas, setQuotas] = useState<PostQuotas | null>(null);
    useEffect(() => {
        if (post?.id || parentPostId) return;
        let cancelled = false;
        getMyPostQuotas(selectedPageId ?? null)
            .then((result) => { if (!cancelled) setQuotas(result); })
            .catch((error) => console.error('Could not load your plan limits', error));
        return () => { cancelled = true; };
    }, [post?.id, parentPostId, selectedPageId, saved]);

    const postsAsVisualArtist = postingPages.find((page) => page.id === selectedPageId)?.type === 'visual_artist';
    const quotaKind = ((): keyof PostQuotas | undefined => {
        if (activeType === 'audio') return 'audio';
        if (activeType === 'zine') return 'zine';
        if (activeType === 'post' && (isGallery || postsAsVisualArtist)) return 'art';
        return undefined;
    })();
    const quotaHint = quotas && quotaKind ? remainingMessage(quotas[quotaKind]) : null;

    const handleTypeChange = (type: string) => {
        setActiveType(type);
        setValue('posttype', type);
        if (type !== 'audio') {
            setInternalAddToRadio(false);
            setValue('addToRadio', false);
        }
        if (type !== 'event') {
            setValue('venueid', undefined);
        }
    };

    const venuenameRegistration = register('venuename');

    const normalizeOptionalValue = (value?: string) => {
        const normalized = value?.trim();
        return normalized ? normalized : undefined;
    };

    const onSubmit = async (values: z.infer<typeof PostValidation>) => {
        setUploadError(null);
        setQuotaBlocked(false);
        setIsSaving(true);

        if (post?.id) values.id = post.id;
        if (parentPostId) values.parentPostId = parentPostId;

        if (values.content?.html && values.content.lexical) {
            const { html, lexical } = values.content;
            values.content = html;
            values.lexical = JSON.stringify(lexical);
        }

        values.eventname = normalizeOptionalValue(values.eventname);
        values.venuename = normalizeOptionalValue(values.venuename);
        values.address = normalizeOptionalValue(values.address);

        // Audio has its own required fields; savePost checks the uploaded mp3.
        if (activeType !== 'audio' && isEmptyPost({ posttype: values.posttype, content: values.content, postfiles: images })) {
            setUploadError('Write something or add an image.');
            setIsSaving(false);
            return;
        }

        // Checked here as well as on the server, before anything uploads, because a
        // server action's error message does not reach the browser in production.
        if (values.posttype === 'event') {
            values.pricemin = dollarsToCents(values.pricemindollars);
            values.pricemax = dollarsToCents(values.pricemaxdollars);
            const checked = parseEventFields(values, { isNew: !post?.id });
            if (!checked.ok) {
                setUploadError(checked.error);
                setIsSaving(false);
                return;
            }
        }

        try {
            const uploadResult = await handleUpload(values);
            Object.assign(values, uploadResult);
        } catch (error: any) {
            console.error('Upload failed', error);
            const is413 = error?.statusCode === 413 || error?.message?.includes('Body exceeded');
            const reason = error instanceof Error ? ` (${error.message})` : '';
            setUploadError(is413 ? 'File is too large. Please upload an MP3 under 10MB.' : `Upload failed${reason}. Please try again.`);
            setIsSaving(false);
            return;
        }

        // Strip file objects after upload — only the filename is needed server-side.
        // Passing raw File / base64 data URLs to a server action blows Vercel's 4.5MB limit.
        delete (values as any).postfileObj;
        if (values.coverartfile?.name) {
            values.coverartfile = { name: values.coverartfile.name };
        }

        if (values.posttype === 'audio') {
            values.posttype = 'post';
        }

        // Only events have a lineup: existing acts go by page id, new ones by name.
        // While the field is hidden, send none so savePost leaves saved lineups alone.
        const lineup = SHOW_LINEUP && values.posttype === 'event'
            ? (values.lineup ?? []).map((act) => act.pageId ? { pageId: act.pageId } : { name: act.name })
            : undefined;
        const result = await savePost({ ...values, lineup });
        if (isQuotaError(result)) {
            setUploadError(quotaMessage(result));
            setQuotaBlocked(true);
            setIsSaving(false);
            return;
        }

        if (post?.id) {
            dispatchEvent(new CustomEvent("postsUpdated", { detail: { action: 'edit', postid: post.id } }));
        } else {
            dispatchEvent(new Event('postsUpdated'));
        }

        setIsSaving(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);

        if (!post?.id) {
            setClearEditor(true);
            clearFiles();
        }
    };

    useEffect(() => {
        // Only after a real save: react-hook-form also counts a submit that stopped on a
        // validation or upload error as successful, which would wipe what the user typed.
        if (saved && !post?.id) {
            // Keep the tab the user is on; the defaults hold the type the form opened with.
            reset({ ...defaultValues, posttype: activeType, pageid: getValues('pageid') });
            resetVenueSearch();
        }
    }, [saved, post?.id]);

    useEffect(() => {
        const handleEditorUpdated = () => setClearEditor(false);
        window.addEventListener('editorUpdated', handleEditorUpdated);
        return () => window.removeEventListener('editorUpdated', handleEditorUpdated);
    }, []);

    const handleSetupTempFile = async (file: File) => {
        await setupTempFile(file);
        if (file?.type.match(/audio/)) {
            setFileSelectedForRadio(true);
            onAudioFileSelected?.(true);
        }
    };

    const aiIfyControls = (
        <>
            {isAIIfied && (
                <button onClick={() => resetPost(editorRef)} type='button' className="bg-white border border-gray-500 px-2.5 py-0.5 rounded-full text-gray-500 uppercase font-semibold cursor-pointer text-xs">
                    Reset
                </button>
            )}
            <div className="relative">
                {showTones && (
                    <>
                        <div className="fixed inset-0 z-10" aria-hidden="true" onClick={() => setShowTones(false)} onKeyDown={(e) => e.key === 'Escape' && setShowTones(false)} />
                        <div className="absolute top-full mt-2 right-0 z-20 bg-white border border-gray-200 rounded-xl shadow-lg p-3 w-82 max-w-[calc(100vw-3rem)]">
                            <div className="text-xs font-semibold text-gray-400 uppercase mb-2">Pick a tone</div>
                            <div className="flex flex-wrap gap-2">
                                {boringAdjectives?.map((adjective) => (
                                    <button
                                        key={adjective}
                                        type="button"
                                        onClick={() => aiIfy(editorRef, adjective)}
                                        className="px-3 py-1 rounded-full bg-gray-100 hover:bg-orange hover:text-white text-sm font-medium text-gray-700 transition-colors capitalize cursor-pointer"
                                    >
                                        {adjective}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                )}
                <button
                    onClick={() => setShowTones(!showTones)}
                    type='button'
                    className="flex items-center justify-center w-8 h-8 rounded-full text-gray-500 hover:text-orange cursor-pointer disabled:opacity-50"
                    disabled={isSaving}
                    aria-label="AI-ify your post"
                    title="AI-ify"
                >
                    <BiSolidMagicWand size={20} />
                </button>
            </div>
        </>
    );

    return (
        <form onSubmit={handleSubmit(onSubmit, (errors) => console.log('Zod validation errors:', errors))}>
            <div>
                {isScheduledPost &&
                    <EventFields
                        register={register}
                        control={control}
                        venuenameRegistration={venuenameRegistration}
                        setValue={setValue}
                        setVenueQuery={setVenueQuery}
                        setIsVenueSearchOpen={setIsVenueSearchOpen}
                        isVenueSearchOpen={isVenueSearchOpen}
                        isScheduledPost={isScheduledPost}
                        venueSuggestions={venueSuggestions}
                        isVenueSearching={isVenueSearching}
                        selectVenue={selectVenue}
                        errors={errors}
                    />
                }

                {isScheduledPost && <EventDetailsFields register={register} control={control} isEdit={Boolean(post?.id)} />}

                {SHOW_LINEUP && isScheduledPost &&
                    <div className="mb-4">
                        <Controller
                            control={control}
                            name='lineup'
                            render={({ field }) => <LineupField value={field.value ?? []} onChange={field.onChange} />}
                        />
                    </div>
                }

                {activeType === 'audio'
                    ? <AudioFields register={register} control={control} setValue={setValue} setupTempFile={handleSetupTempFile} clearEditor={clearEditor} errors={errors} />
                    : <Controller
                        control={control}
                        name='content'
                        render={({ field }) => (
                            <RTEditor
                                ref={editorRef}
                                onChange={field.onChange}
                                clearEditor={clearEditor}
                                content={post?.lexical ?? ""}
                                currentUserDetailsId={user?.userdetails?.id || 0}
                                toolbarExtras={aiIfyControls}
                            />
                        )}
                    />
                }

                {tempFile?.type.match(/audio/) && (
                    <div className="flex justify-center">
                        <audio src={tempFile.url} controls />
                    </div>
                )}

                {activeType !== 'audio' && !tempFile && images.length > 0 && (
                    <ImageStrip images={images} onRemove={removeImage} onMove={moveImage} />
                )}

                {uploadError && (
                    <div className="mx-4 mb-2 rounded bg-red-100 border border-red-400 px-3 py-2 text-sm text-red-700">
                        {uploadError}
                        {quotaBlocked && <> <Link href="/pricing" className="underline">See plans</Link></>}
                    </div>
                )}

                {activeType === 'audio' && fileSelectedForRadio && (
                    <>
                        <div className="flex items-center gap-2 mb-3">
                            <label className="switch" aria-label="Add to streaming radio">
                                <input
                                    type="checkbox"
                                    checked={internalAddToRadio}
                                    onChange={(e) => {
                                        setInternalAddToRadio(e.target.checked);
                                        setValue('addToRadio', e.target.checked);
                                    }}
                                />
                                <span className="slider round"></span>
                            </label>
                            <div className="text-xs">Add to streaming radio</div>
                        </div>
                        <div className="text-sm italic" id="toc">
                            By uploading, you attest that you are the copyright owner of the selected track, and you grant LVArtandMusic.com non-exclusive rights to stream your track for promotional purposes without royalties or compensation.
                        </div>
                    </>
                )}

                {allowTypeSwitch && (
                    <div className="mt-2 px-4 flex items-center gap-2">
                        <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Post Type:</span>
                        <PostTypeSelector activeType={activeType} onChange={handleTypeChange} />
                    </div>
                )}

                {quotaHint && (
                    <p className="px-4 pt-2 text-xs text-gray-500">
                        {quotaHint} <Link href="/pricing" className="underline">See plans</Link>
                    </p>
                )}

                <div className={`${allowTypeSwitch ? '' : 'mt-2 '}flex items-center p-4 gap-2`}>
                    <div className="flex-1 min-w-0">
                        {activeType !== 'audio' && (
                            <div className="flex gap-3">
                                <MediaUpload register={register} setValue={setValue} setTempImages={addImages} saved={saved} />
                                {!allowTypeSwitch && (
                                    <>
                                        <AudioUploadLink />
                                        <AddEventLink />
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center shrink-0">
                        {postingPages.length > 0 &&
                            <Controller
                                control={control}
                                name='pageid'
                                render={({ field }) => (
                                    <label className="me-2 flex items-center gap-1 text-xs text-gray-500">
                                        Post as
                                        <select
                                            value={field.value ?? ''}
                                            onChange={(event) => field.onChange(event.target.value ? Number(event.target.value) : null)}
                                            className="max-w-40 rounded-full border border-gray-300 px-2 py-1 text-xs"
                                        >
                                            <option value=''>Me (@{user.userdetails?.handle})</option>
                                            {postingPages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}
                                        </select>
                                    </label>
                                )}
                            />
                        }
                        {isSaving && <div className="me-2"><Spinner /></div>}

                        {saved && (
                            <div className="me-2 bg-green-200 text-xs font-semibold uppercase text-green-700 border-1 border-green-700 px-2 py-1 rounded-sm"
                                style={{ opacity: 0, animation: 'fade-in-out 3s ease-in-out' }}>
                                {activeType === 'zine' ? 'Submitted for review' : 'Post Saved'}
                            </div>
                        )}

                        <button type='submit' className="bg-orange px-3.5 py-1.5 rounded-full text-white uppercase font-semibold cursor-pointer disabled:bg-orange-200 text-sm" disabled={isSaving}>
                            Post
                        </button>
                    </div>
                </div>
            </div>
        </form>
    );
};

export default PostForm;
