import { prisma } from '@/prisma';
import { diffEvent, diffLineup, type EventChange, type EventSnapshot } from './eventChanges';

// Records event changes for the Heads up widget. Trusted: called from the event save paths
// (saveTrustedPost and the importer) after they have decided the change is allowed.

export const loadEventSnapshot = async (eventId: number): Promise<EventSnapshot | null> => {
	const event = await prisma.events.findUnique({
		where: { id: eventId },
		select: {
			eventdate: true, venueid: true, pricetype: true, pricemin: true, pricemax: true, soldout: true,
			venues: { select: { venuename: true } },
		},
	});
	if (!event) return null;
	const { venues, ...fields } = event;
	return { ...fields, venuename: venues?.venuename ?? null };
};

const saveChanges = async (eventId: number, changes: EventChange[]) => {
	if (!changes.length) return;
	await prisma.eventchanges.createMany({ data: changes.map((change) => ({ ...change, eventid: eventId })) });
};

// Compares the event now with the snapshot taken before the update. A no-op edit writes nothing.
export const recordEventChanges = async (eventId: number, before: EventSnapshot | null): Promise<void> => {
	if (!before) return;
	const after = await loadEventSnapshot(eventId);
	if (!after) return;
	await saveChanges(eventId, diffEvent(before, after));
};

export const recordLineupChange = async (eventId: number, beforePageIds: number[], afterPageIds: number[]): Promise<void> => {
	const pages = await prisma.pages.findMany({ where: { id: { in: afterPageIds } }, select: { id: true, name: true } });
	const change = diffLineup(beforePageIds, pages);
	await saveChanges(eventId, change ? [change] : []);
};
