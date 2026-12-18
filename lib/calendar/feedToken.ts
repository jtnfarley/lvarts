import { createHash, randomBytes } from 'node:crypto';

// The secret in a member's calendar link. Only its hash is stored, so a database leak doesn't
// expose working links, and the member sees the link once, when it is made.

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newFeedToken = (): string => randomBytes(32).toString('base64url');

export const hashFeedToken = (token: string): string => createHash('sha256').update(token).digest('hex');

// The route's path segment, with or without ".ics", or null when it can't be a token.
export const tokenFromPath = (segment: string): string | null => {
	const token = segment.endsWith('.ics') ? segment.slice(0, -4) : segment;
	return TOKEN_PATTERN.test(token) ? token : null;
};

export const feedUrl = (siteUrl: string, token: string): string => `${siteUrl}/api/calendar/${token}.ics`;
