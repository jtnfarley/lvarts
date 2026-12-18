// "in 2 days, 3 hours" style text for the Next up countdown. Pure, so it is tested on its own.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const unit = (count: number, name: string) => `${count} ${name}${count === 1 ? '' : 's'}`;

export const countdownText = (startsAt: Date, now: Date): string => {
	const left = startsAt.getTime() - now.getTime();
	if (left <= 0) return 'Starting now';

	const days = Math.floor(left / DAY);
	const hours = Math.floor((left % DAY) / HOUR);
	const minutes = Math.floor((left % HOUR) / MINUTE);

	if (days > 0) return `in ${unit(days, 'day')}${hours ? `, ${unit(hours, 'hour')}` : ''}`;
	if (hours > 0) return `in ${unit(hours, 'hour')}${minutes ? `, ${unit(minutes, 'minute')}` : ''}`;
	return `in ${unit(Math.max(minutes, 1), 'minute')}`;
};

// A Google Maps directions link to the venue.
export const directionsUrl = (venueName: string | null, address: string | null): string | null => {
	const destination = [venueName, address].filter(Boolean).join(', ');
	return destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : null;
};
