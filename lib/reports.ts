import { z } from 'zod';

export const REPORT_REASONS = {
    spam: 'Spam or scam',
    harassment: 'Harassment or bullying',
    hate: 'Hate speech',
    sexual: 'Sexual or explicit content',
    violence: 'Violence or threats',
    other: 'Something else',
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const REPORT_STATUSES = ['open', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

const reasonKeys = Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]];

// A report is about exactly one thing: a post (comments are posts too), a profile or a page.
export const reportInputSchema = z
    .object({
        postid: z.number().int().positive().optional(),
        userdetailsid: z.number().int().positive().optional(),
        pageid: z.number().int().positive().optional(),
        reason: z.enum(reasonKeys),
        details: z.string().trim().max(500).optional(),
    })
    .refine((input) => [input.postid, input.userdetailsid, input.pageid].filter((id) => id !== undefined).length === 1, {
        message: 'Report one post, user or page',
    });

export type ReportInput = z.infer<typeof reportInputSchema>;
