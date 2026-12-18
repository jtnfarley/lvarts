'use client'

import { useState } from "react";
import Link from "next/link";
import { dismissHeadsUp } from "@/app/actions/dashboard";
import { EVENT_CHANGE_FIELDS } from "@/lib/events/eventChanges";
import { formatDate } from "@/lib/utils";
import type { HeadsUpItem, WidgetData } from "@/lib/models/dashboard";

const whenText = (iso: string | null) => (iso ? formatDate(new Date(iso)) : 'not set');

// One line about what changed, e.g. "Was $10, now $15".
const detail = (change: HeadsUpItem): string => {
	switch (change.field) {
		case 'soldout':
			return change.newvalue === 'Sold out' ? 'Tickets are sold out.' : 'Tickets are on sale again.';
		case 'price':
			return `Was ${change.oldvalue ?? 'not announced'}, now ${change.newvalue ?? 'not announced'}.`;
		case 'starttime':
			return `Now ${whenText(change.newvalue)} (was ${whenText(change.oldvalue)}).`;
		case 'venue':
			return `Now at ${change.newvalue ?? 'a venue to be announced'}${change.oldvalue ? ` (was ${change.oldvalue})` : ''}.`;
		case 'lineup':
			return `Added: ${change.newvalue ?? ''}.`;
	}
};

export default function HeadsUpView({ data: changes }: { data: WidgetData['headsUp'] }) {
	const [dismissed, setDismissed] = useState(false);
	const [working, setWorking] = useState(false);
	const [error, setError] = useState('');
	const shown = dismissed ? [] : changes;

	const dismiss = async () => {
		setWorking(true);
		setError('');
		try {
			const result = await dismissHeadsUp();
			if (!result.ok) return setError(result.error);
			setDismissed(true);
		} catch (dismissError) {
			console.error('Dismissing Heads up failed', dismissError);
			setError('That did not work. Please try again.');
		} finally {
			setWorking(false);
		}
	};

	return (
		<section className="lvartsmusic-card">
			<div className="flex items-center justify-between gap-2 px-4 pt-3">
				<h2 className="text-xl font-extrabold text-lvartsmusic-foreground">Heads up</h2>
				{shown.length > 0 &&
					<button type="button" onClick={dismiss} disabled={working} className="text-xs text-lvartsmusic-muted hover:text-lvartsmusic-foreground disabled:opacity-50">
						Dismiss all
					</button>
				}
			</div>
			{shown.length ?
				<ul className="mt-1">
					{shown.map((change) => (
						<li key={change.id}>
							<Link href={`/post/${change.postId}`} className="block px-4 py-2 transition-colors hover:bg-black/5 dark:hover:bg-white/10">
								<span className="block text-xs font-bold uppercase tracking-wide text-lvartsmusic-accent">{EVENT_CHANGE_FIELDS[change.field]}</span>
								<span className="block truncate text-sm font-bold text-lvartsmusic-foreground">{change.eventName}</span>
								<span className="block text-xs text-lvartsmusic-muted">{detail(change)}</span>
							</Link>
						</li>
					))}
				</ul>
				:
				<p className="px-4 py-3 text-sm text-lvartsmusic-muted">No changes to events you marked.</p>
			}
			{error && <p role="alert" className="px-4 pb-3 text-xs text-rose-500">{error}</p>}
		</section>
	);
}
