import type { PlanBadge as PlanBadgeKind } from '@/lib/models/plans';

const LABELS: Record<PlanBadgeKind, string> = {
	supporter: 'Supporter',
	artist: 'Artist',
	venue: 'Venue',
};

// A member's paid plan, on their profile card and on pages they own.
export default function PlanBadge({ badge }: { badge: PlanBadgeKind }) {
	return (
		<span className='inline-block rounded-full border border-orange px-2 py-0.5 text-xs font-semibold text-orange' title={`${LABELS[badge]} member`}>
			{LABELS[badge]}
		</span>
	);
}
