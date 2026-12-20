import Link from "next/link";
import type { WidgetData } from "@/lib/models/dashboard";
import type { QuotaKind } from "@/lib/models/plans";

const LABELS: Record<QuotaKind, string> = {
	page: "Pages",
	manager: "Managers",
	audio: "Audio tracks",
	art: "Art posts",
	zine: "Zine posts this month",
};

export default function PlanUsageView({ data }: { data: WidgetData['planUsage'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">
				<Link href="/settings/plan">Your plan: {data.planName}</Link>
			</h2>
			<ul className="flex flex-col gap-2 px-4 py-3 text-sm">
				{data.usage.map(({ kind, used, limit }) => (
					<li key={kind}>
						<div className="flex justify-between">
							<span>{LABELS[kind]}</span>
							<span>{limit === null ? `${used}` : `${used} of ${limit}`}</span>
						</div>
						{limit !== null && (
							<div className="mt-1 h-1.5 rounded-full bg-lvartsmusic-border" role="progressbar" aria-label={LABELS[kind]} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
								<div className={`h-1.5 rounded-full ${used >= limit ? "bg-rose-500" : "bg-orange"}`} style={{ width: `${Math.min(100, (used / Math.max(limit, 1)) * 100)}%` }} />
							</div>
						)}
					</li>
				))}
				<li className="flex justify-between">
					<span>Agent credits</span>
					<span>{data.credits.total}</span>
				</li>
			</ul>
			{data.planKey !== "venue" && (
				<Link href="/pricing" className="lvartsmusic-pill-outline mx-4 mb-3 block text-center">Upgrade for more</Link>
			)}
		</section>
	);
}
