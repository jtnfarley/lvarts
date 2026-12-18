import type { QuotaError, QuotaKind } from '@/lib/models/plans';

// Browser-safe: forms turn a blocked action into this sentence and add a link to /pricing.

const NOUNS: Record<QuotaKind, string> = {
	page: 'pages',
	manager: 'managers on this page',
	audio: 'tracks',
	art: 'art posts',
	zine: 'zine posts this month',
};

export const quotaMessage = ({ kind, used, limit, planName }: Omit<QuotaError, 'error'>): string =>
	`You've used ${used} of ${limit} ${NOUNS[kind]} on ${planName}. Upgrade for more.`;

export const isQuotaError = (value: unknown): value is QuotaError =>
	typeof value === 'object' && value !== null && 'error' in value && value.error === 'quota';
