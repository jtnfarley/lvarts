import { easternParts, easternWallTimeToDate } from '@/lib/cards/text';

// The month view's calendar maths, all in Eastern time. Pure, so the loader, the view and tests share it.

export type CalendarMonth = { year: number; month: number };

export const easternMonth = (now: Date): CalendarMonth => {
	const { year, month } = easternParts(now);
	return { year, month };
};

const nextMonth = ({ year, month }: CalendarMonth): CalendarMonth =>
	month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

// From midnight on the 1st to midnight on the 1st of the next month.
export const monthRange = (value: CalendarMonth): { startsAt: Date; endsAt: Date } => {
	const next = nextMonth(value);
	return {
		startsAt: easternWallTimeToDate(value.year, value.month, 1),
		endsAt: easternWallTimeToDate(next.year, next.month, 1),
	};
};

// Weeks starting on Sunday; null fills the days before the 1st and after the last day.
export const monthGrid = ({ year, month }: CalendarMonth): (number | null)[][] => {
	const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
	const cells: (number | null)[] = [
		...Array.from({ length: firstWeekday }, () => null),
		...Array.from({ length: daysInMonth }, (_, index) => index + 1),
	];
	while (cells.length % 7) cells.push(null);

	const weeks: (number | null)[][] = [];
	for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7));
	return weeks;
};

export const easternDayOfMonth = (date: Date): number => easternParts(date).day;
