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

// Shown before the member starts, e.g. "3 of 5 tracks left on Free". Nothing for unlimited kinds.
export const remainingMessage = ({ kind, used, limit, planName }: { kind: QuotaKind; used: number; limit: number | null; planName: string }): string | null => {
	if (limit === null) return null;
	const left = Math.max(0, limit - used);
	return left === 0
		? `You've used ${used} of ${limit} ${NOUNS[kind]} on ${planName}.`
		: `${left} of ${limit} ${NOUNS[kind]} left on ${planName}.`;
};

export const isQuotaError = (value: unknown): value is QuotaError =>
	typeof value === 'object' && value !== null && 'error' in value && value.error === 'quota';
