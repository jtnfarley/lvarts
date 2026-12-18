import { priceLabel } from './eventFields';

// What changed on an event, for the Heads up widget. Pure, so the diff is tested on its own;
// the database side is lib/events/eventChangeStore.ts.

export const EVENT_CHANGE_FIELDS = {
	soldout: 'Sold out',
	price: 'Price changed',
	starttime: 'Time changed',
	venue: 'Venue changed',
	lineup: 'Lineup added',
} as const;

export type EventChangeField = keyof typeof EVENT_CHANGE_FIELDS;

export const isEventChangeField = (value: unknown): value is EventChangeField =>
	typeof value === 'string' && Object.hasOwn(EVENT_CHANGE_FIELDS, value);

export type EventSnapshot = {
	eventdate: Date | null;
	venueid: number | null;
	venuename: string | null;
	pricetype: string | null;
	pricemin: number | null;
	pricemax: number | null;
	soldout: boolean;
};

// Values are display text, except starttime, which is an ISO timestamp so the reader formats it.
export type EventChange = { field: EventChangeField; oldvalue: string | null; newvalue: string | null };

const soldOutLabel = (soldout: boolean) => (soldout ? 'Sold out' : 'On sale');

export const diffEvent = (before: EventSnapshot, after: EventSnapshot): EventChange[] => {
	const changes: EventChange[] = [];

	if (before.soldout !== after.soldout) {
		changes.push({ field: 'soldout', oldvalue: soldOutLabel(before.soldout), newvalue: soldOutLabel(after.soldout) });
	}

	const oldPrice = priceLabel(before) ?? null;
	const newPrice = priceLabel(after) ?? null;
	if (oldPrice !== newPrice) changes.push({ field: 'price', oldvalue: oldPrice, newvalue: newPrice });

	if (before.eventdate?.getTime() !== after.eventdate?.getTime()) {
		changes.push({ field: 'starttime', oldvalue: before.eventdate?.toISOString() ?? null, newvalue: after.eventdate?.toISOString() ?? null });
	}

	if (before.venueid !== after.venueid) {
		changes.push({ field: 'venue', oldvalue: before.venuename, newvalue: after.venuename });
	}

	return changes;
};

// Only additions count: an act dropping off is not announced.
export const diffLineup = (beforePageIds: number[], after: { id: number; name: string }[]): EventChange | null => {
	const added = after.filter((page) => !beforePageIds.includes(page.id));
	return added.length ? { field: 'lineup', oldvalue: null, newvalue: added.map((page) => page.name).join(', ') } : null;
};
