'use server'

import { after } from 'next/server';
import { Prisma } from '@prisma/client';
import { isLoggedIn } from '@/app/data/currentUser';
import { prisma } from '@/prisma';
import { sendAdminAlert } from '@/lib/mail';
import { claimAiUse } from '@/lib/aiUsage';
import { REPORT_REASONS, reportInputSchema, type ReportReason } from '@/lib/reports';
import { canManagePage } from '@/lib/auth/canManagePage';

type ReportResult = { ok: true } | { ok: false; error: string };

const siteUrl = () => process.env.NEXTAUTH_URL ?? 'https://www.lvartandmusic.com';

// Runs after the response; a failed email must not fail the report, which is already saved.
const alertAdmin = async (lines: string[], reason: ReportReason) => {
    try {
        await sendAdminAlert(`New report: ${REPORT_REASONS[reason]}`, lines.join('\n'));
    } catch (error) {
        console.error('Report alert email failed', error);
    }
};

const reportTargetLine = (postid?: number, userdetailsid?: number, pageHandle?: string): string => {
    if (postid !== undefined) return `Post: ${siteUrl()}/post/${postid}`;
    if (pageHandle !== undefined) return `Page: ${siteUrl()}/p/${pageHandle}`;
    return `Profile id: ${userdetailsid}`;
};

export const reportContent = async (input: unknown): Promise<ReportResult> => {
    const parsed = reportInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: 'Please choose a reason.' };
    const { postid, userdetailsid, pageid, reason, details } = parsed.data;

    const user = await isLoggedIn();
    const reporterId = user?.userdetails?.id;
    if (!reporterId) return { ok: false, error: 'Please sign in to report content.' };

    let pageHandle: string | undefined;
    if (pageid !== undefined) {
        const page = await prisma.pages.findUnique({ where: { id: pageid }, select: { handle: true } });
        if (!page) return { ok: false, error: 'That content no longer exists.' };
        if (await canManagePage(reporterId, pageid)) return { ok: false, error: "You can't report your own content." };
        pageHandle = page.handle;
    } else {
        // The first usertoposts row is the author.
        const reportedUserId =
            postid !== undefined
                ? (await prisma.usertoposts.findFirst({
                      where: { postid },
                      orderBy: { id: 'asc' },
                      select: { userdetailsid: true },
                  }))?.userdetailsid
                : (await prisma.userdetails.findUnique({ where: { id: userdetailsid }, select: { id: true } }))?.id;
        if (reportedUserId === undefined) return { ok: false, error: 'That content no longer exists.' };
        if (reportedUserId === reporterId) return { ok: false, error: "You can't report your own content." };
    }

    // Each report emails the admin, so one account cannot send an unlimited number.
    const claim = await claimAiUse('report', reporterId, { perUserLimit: 20, siteLimit: 300, windowHours: 24 });
    if (!claim.ok) return { ok: false, error: 'You have sent a lot of reports today. Please try again tomorrow.' };

    try {
        await prisma.reports.create({
            data: {
                reporteruserdetailsid: reporterId,
                postid,
                reporteduserdetailsid: userdetailsid,
                pageid,
                reason,
                details: details || null,
            },
        });
    } catch (error) {
        // The unique indexes mean this person already reported it; nothing more to record.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return { ok: true };
        }
        throw error;
    }

    after(() =>
        alertAdmin(
            [
                `Reason: ${REPORT_REASONS[reason]}`,
                reportTargetLine(postid, userdetailsid, pageHandle),
                `Reported by: @${user?.userdetails?.handle ?? reporterId}`,
                details ? `Details: ${details}` : 'Details: (none)',
                '',
                `Review: ${siteUrl()}/admin/reports`,
            ],
            reason
        )
    );

    return { ok: true };
};
