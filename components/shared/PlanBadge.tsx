import type { PlanBadge as PlanBadgeKind } from '@/lib/models/plans';

type BadgeKind = PlanBadgeKind | 'founding';

const LABELS: Record<BadgeKind, string> = {
	supporter: 'Supporter',
	artist: 'Artist',
	venue: 'Venue',
	founding: 'Founding',
};

// A member's paid plan, on their profile card and on pages they own, or the founding member badge.
export default function PlanBadge({ badge }: { badge: BadgeKind }) {
	return (
		<span className='inline-block rounded-full border border-orange px-2 py-0.5 text-xs font-semibold text-orange' title={`${LABELS[badge]} member`}>
			{LABELS[badge]}
		</span>
	);
}
