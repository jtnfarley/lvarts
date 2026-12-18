'use client'

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
	closestCorners,
	DndContext,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
	type DragEndEvent,
	type DragOverEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { loadWidgetPreview, resetDashboardLayout, saveDashboardLayout } from "@/app/actions/dashboard";
import { DEFAULT_LAYOUT } from "@/lib/dashboard/defaultLayout";
import {
	addWidget,
	findWidget,
	isColumnFull,
	moveToOtherColumn,
	moveWidgetBy,
	moveWidgetTo,
	removeWidget,
	replaceWidget,
	unplacedWidgets,
} from "@/lib/dashboard/editLayout";
import { isWidgetKey, WIDGETS } from "@/lib/dashboard/widgets";
import type { WidgetResult } from "@/lib/dashboard/loadSafely";
import type { DashboardArea, DashboardLayout, LoadedWidget, PlacedWidget, WidgetKey } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import EditColumn, { type WidgetActions } from "./EditColumn";

type Results = Partial<Record<WidgetKey, WidgetResult<LoadedWidget>>>;

type Props = {
	initialLayout: DashboardLayout;
	initialIsDefault: boolean;
	initialResults: Results;
	viewer: User;
	// The composer and feed, shown dimmed and not interactive while editing.
	children: React.ReactNode;
};

const PREVIEW_DELAY_MS = 300;

const LEAVE_WARNING = 'You have unsaved changes to your home page. Leave without saving?';

const barButton = "rounded-full border border-white/30 px-3 py-1 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-50";

const isArea = (value: unknown): value is DashboardArea => value === 'left' || value === 'right';

export default function DashboardEditor({ initialLayout, initialIsDefault, initialResults, viewer, children }: Props) {
	const router = useRouter();
	const [layout, setLayout] = useState(initialLayout);
	// True while the draft is the default layout, so saving it clears the member's rows instead.
	const [isDefault, setIsDefault] = useState(initialIsDefault);
	const [results, setResults] = useState<Results>(initialResults);
	const [dirty, setDirty] = useState(false);
	const [libraryOpen, setLibraryOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');
	// Set just before the editor navigates away itself, so the unsaved-changes warning stays quiet.
	const leaving = useRef(false);

	useWarnOnLeave(dirty, leaving);

	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	const change = (next: DashboardLayout) => {
		setLayout(next);
		setIsDefault(false);
		setDirty(true);
	};

	// The latest preview request per widget, so a slow older answer can't overwrite a newer one.
	const previewRequests = useRef(new Map<WidgetKey, number>());
	const previewTimers = useRef(new Map<WidgetKey, ReturnType<typeof setTimeout>>());

	useEffect(() => {
		const timers = previewTimers.current;
		return () => timers.forEach((timer) => clearTimeout(timer));
	}, []);

	// Never rejects: a failed preview shows the widget's error card and a message.
	const preview = async (widget: PlacedWidget) => {
		const requestId = (previewRequests.current.get(widget.key) ?? 0) + 1;
		previewRequests.current.set(widget.key, requestId);
		let result: WidgetResult<LoadedWidget> = { ok: false };
		try {
			const answer = await loadWidgetPreview(widget.key, widget.config);
			if (answer.ok) result = answer.widget;
			else setError(answer.error);
		} catch (previewError) {
			console.error('Widget preview failed', previewError);
			setError('That widget could not be loaded. Please try again.');
		}
		if (previewRequests.current.get(widget.key) !== requestId) return;
		setResults((current) => ({ ...current, [widget.key]: result }));
	};

	// Loads widgets that have no data yet, or data loaded with other settings.
	const refreshPreviews = async (next: DashboardLayout) => {
		const stale = [...next.left, ...next.right].filter((widget) => {
			const result = results[widget.key];
			return !result || (result.ok && JSON.stringify(result.data.config) !== JSON.stringify(widget.config));
		});
		await Promise.all(stale.map(preview));
	};

	const add = async (key: WidgetKey, area: DashboardArea) => {
		const next = addWidget(layout, key, area);
		change(next);
		await refreshPreviews(next);
	};

	// Settings changes come in bursts (clicking through pills), so the preview waits for a pause.
	const changeSettings = (widget: PlacedWidget) => {
		change(replaceWidget(layout, widget));
		clearTimeout(previewTimers.current.get(widget.key));
		previewTimers.current.set(widget.key, setTimeout(() => void preview(widget), PREVIEW_DELAY_MS));
	};

	const actions: WidgetActions = {
		moveBy: (key, delta) => change(moveWidgetBy(layout, key, delta)),
		moveToOtherColumn: (key) => change(moveToOtherColumn(layout, key)),
		remove: (key) => change(removeWidget(layout, key)),
		changeSettings,
	};

	const reset = async () => {
		setLayout(DEFAULT_LAYOUT);
		setIsDefault(true);
		setDirty(true);
		await refreshPreviews(DEFAULT_LAYOUT);
	};

	const leave = () => {
		leaving.current = true;
		router.push('/home');
	};

	const save = async () => {
		setSaving(true);
		setError('');
		const result = isDefault ? await resetDashboardLayout() : await saveDashboardLayout(layout);
		if (!result.ok) {
			setError(result.error);
			setSaving(false);
			return;
		}
		leave();
	};

	// Where a dragged widget would land: over a column's empty space, or over another widget.
	const dropTarget = (overId: unknown): { area: DashboardArea; index: number } | null => {
		if (isArea(overId)) return { area: overId, index: layout[overId].length };
		return isWidgetKey(overId) ? findWidget(layout, overId) : null;
	};

	// Crossing into the other column happens while dragging, so the item can be sorted there.
	const onDragOver = ({ active, over }: DragOverEvent) => {
		if (!isWidgetKey(active.id) || !over) return;
		const from = findWidget(layout, active.id);
		const to = dropTarget(over.id);
		if (!from || !to || from.area === to.area) return;
		change(moveWidgetTo(layout, active.id, to.area, to.index));
	};

	const onDragEnd = ({ active, over }: DragEndEvent) => {
		if (!isWidgetKey(active.id) || !over) return;
		const from = findWidget(layout, active.id);
		const to = dropTarget(over.id);
		if (!from || !to || (from.area === to.area && from.index === to.index)) return;
		change(moveWidgetTo(layout, active.id, to.area, to.index));
	};

	const library = unplacedWidgets(layout);

	return (
		<div className="flex w-full flex-col">
			<div className="sticky top-16 z-10 bg-neutral-900 px-4 py-3 text-white">
				<div className="mx-auto flex max-w-[1265px] flex-wrap items-center gap-x-4 gap-y-2">
					<div className="min-w-0 flex-1">
						<h1 className="text-base font-extrabold">Editing your home page</h1>
						<p className="text-xs text-white/70">
							Add, remove and arrange the widgets beside your feed. Nothing changes until you save.
						</p>
					</div>
					<div className="flex flex-wrap gap-2">
						<button type="button" className={barButton} onClick={() => setLibraryOpen((open) => !open)} aria-expanded={libraryOpen} aria-controls="widget-library">
							Add widgets
						</button>
						<button type="button" className={barButton} onClick={reset} disabled={saving}>Reset to default</button>
						<button type="button" className={barButton} onClick={leave} disabled={saving}>Cancel</button>
						<button type="button" className="rounded-full bg-lvartsmusic-accent px-4 py-1 text-sm font-semibold text-lvartsmusic-accent-foreground disabled:opacity-50" onClick={save} disabled={saving}>
							{saving ? 'Saving…' : 'Save layout'}
						</button>
					</div>
				</div>
				{error &&
					<p role="alert" className="mx-auto mt-2 max-w-[1265px] text-sm text-red-300">{error}</p>
				}
			</div>

			{libraryOpen &&
				<div id="widget-library" className="mx-auto w-full max-w-[1265px] px-4 pt-4">
					{library.length === 0 ?
						<p className="text-sm text-lvartsmusic-muted">Every widget is already on your page.</p>
						:
						<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
							{library.map((key) => (
								<li key={key} className="lvartsmusic-card flex flex-col gap-2 p-4">
									<h2 className="text-base font-bold text-lvartsmusic-foreground">{WIDGETS[key].title}</h2>
									<p className="flex-1 text-sm text-lvartsmusic-muted">{WIDGETS[key].description}</p>
									<p className="text-xs text-lvartsmusic-muted">Source: {WIDGETS[key].sourceLabel}</p>
									<div className="flex flex-wrap gap-2">
										<button type="button" className="lvartsmusic-pill-outline" onClick={() => add(key, 'left')} disabled={isColumnFull(layout, 'left')}>
											+ Left column
										</button>
										<button type="button" className="lvartsmusic-pill-outline" onClick={() => add(key, 'right')} disabled={isColumnFull(layout, 'right')}>
											+ Right column
										</button>
									</div>
								</li>
							))}
						</ul>
					}
				</div>
			}

			<DndContext sensors={sensors} collisionDetection={closestCorners} onDragOver={onDragOver} onDragEnd={onDragEnd}>
				{/* On phones the two columns come first as labeled sections, then the dimmed feed. */}
				<div className="mx-auto flex w-full max-w-[1265px] flex-col px-4 lg:flex-row lg:justify-center lg:px-0">
					<EditColumn
						area="left"
						widgets={layout.left}
						results={results}
						viewer={viewer}
						actions={actions}
						otherColumnFull={isColumnFull(layout, 'right')}
						className="lg:w-[300px] lg:shrink-0 lg:pr-6"
					/>
					<div className="main-container order-last lg:order-none">
						<p className="mb-3 w-full rounded-full border border-dashed border-lvartsmusic-border py-2 text-center text-sm text-lvartsmusic-muted">
							Composer and feed stay in the center
						</p>
						<div inert className="w-full opacity-40">
							{children}
						</div>
					</div>
					<EditColumn
						area="right"
						widgets={layout.right}
						results={results}
						viewer={viewer}
						actions={actions}
						otherColumnFull={isColumnFull(layout, 'left')}
						className="lg:w-87.5 lg:shrink-0 lg:pl-6"
					/>
				</div>
			</DndContext>
		</div>
	);
}

// Warns before a reload, closing the tab, or following a link while there are unsaved changes.
// The browser's back button can't be intercepted in the App Router, so that one is not covered.
function useWarnOnLeave(dirty: boolean, leaving: React.RefObject<boolean>) {
	useEffect(() => {
		if (!dirty) return;

		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			if (leaving.current) return;
			event.preventDefault();
		};
		// Capture phase, so this runs before Next's Link handles the click.
		const onClick = (event: MouseEvent) => {
			if (leaving.current || !(event.target instanceof Element)) return;
			if (!event.target.closest('a[href]')) return;
			if (window.confirm(LEAVE_WARNING)) {
				leaving.current = true;
				return;
			}
			event.preventDefault();
			event.stopPropagation();
		};

		window.addEventListener('beforeunload', onBeforeUnload);
		document.addEventListener('click', onClick, true);
		return () => {
			window.removeEventListener('beforeunload', onBeforeUnload);
			document.removeEventListener('click', onClick, true);
		};
	}, [dirty, leaving]);
}
