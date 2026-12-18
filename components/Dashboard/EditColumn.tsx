'use client'

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BiChevronDown, BiChevronUp, BiCog, BiMove, BiTransferAlt, BiX } from "react-icons/bi";
import { WIDGETS } from "@/lib/dashboard/widgets";
import { emptyWidgetNote } from "@/lib/dashboard/emptyWidgetNote";
import type { WidgetResult } from "@/lib/dashboard/loadSafely";
import type { DashboardArea, LoadedWidget, PlacedWidget, WidgetKey } from "@/lib/models/dashboard";
import type User from "@/lib/models/user";
import { cn } from "@/lib/utils";
import WidgetView, { WidgetError } from "./WidgetView";
import WidgetSettings, { hasSettings } from "./WidgetSettings";

export type WidgetActions = {
	moveBy: (key: WidgetKey, delta: -1 | 1) => void;
	moveToOtherColumn: (key: WidgetKey) => void;
	remove: (key: WidgetKey) => void;
	changeSettings: (widget: PlacedWidget) => void;
};

type ColumnProps = {
	area: DashboardArea;
	widgets: PlacedWidget[];
	results: Partial<Record<WidgetKey, WidgetResult<LoadedWidget>>>;
	viewer: User;
	actions: WidgetActions;
	otherColumnFull: boolean;
	className?: string;
};

const iconButton = "rounded-full p-1 text-lg text-lvartsmusic-muted transition-colors hover:bg-black/5 hover:text-lvartsmusic-foreground disabled:opacity-30 dark:hover:bg-white/10";

// One side column in edit mode: a drop zone with each widget under its own toolbar.
export default function EditColumn({ area, widgets, results, viewer, actions, otherColumnFull, className }: ColumnProps) {
	const { setNodeRef, isOver } = useDroppable({ id: area });
	const label = area === 'left' ? 'Left column' : 'Right column';

	return (
		<section aria-label={label} className={cn("flex flex-col gap-3 pt-4", className)}>
			<h2 className="text-xs font-bold uppercase tracking-wide text-lvartsmusic-muted">{label}</h2>
			<SortableContext id={area} items={widgets.map((widget) => widget.key)} strategy={verticalListSortingStrategy}>
				<div
					ref={setNodeRef}
					className={cn(
						"flex min-h-32 flex-col gap-4 rounded-2xl border-2 border-dashed border-lvartsmusic-border p-2",
						isOver && "border-lvartsmusic-accent",
					)}
				>
					{widgets.length === 0 &&
						<p className="m-auto px-4 py-6 text-center text-sm text-lvartsmusic-muted">Empty. Add a widget from the library.</p>
					}
					{widgets.map((widget, index) => (
						<EditableWidget
							key={widget.key}
							widget={widget}
							result={results[widget.key]}
							viewer={viewer}
							actions={actions}
							isFirst={index === 0}
							isLast={index === widgets.length - 1}
							otherColumnFull={otherColumnFull}
						/>
					))}
				</div>
			</SortableContext>
		</section>
	);
}

type WidgetProps = {
	widget: PlacedWidget;
	result: WidgetResult<LoadedWidget> | undefined;
	viewer: User;
	actions: WidgetActions;
	isFirst: boolean;
	isLast: boolean;
	otherColumnFull: boolean;
};

function EditableWidget({ widget, result, viewer, actions, isFirst, isLast, otherColumnFull }: WidgetProps) {
	const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: widget.key });
	const [settingsOpen, setSettingsOpen] = useState(false);
	const title = WIDGETS[widget.key].title;
	const settingsId = `widget-settings-${widget.key}`;

	return (
		<div
			ref={setNodeRef}
			style={{ transform: CSS.Transform.toString(transform), transition }}
			className={cn("flex flex-col gap-2", isDragging && "relative z-10 opacity-70")}
		>
			<div className="lvartsmusic-card flex items-center gap-1 px-2 py-1">
				{/* Phones use the buttons; dragging needs a pointer or the keyboard. */}
				<button
					type="button"
					ref={setActivatorNodeRef}
					{...attributes}
					{...listeners}
					className={cn(iconButton, "hidden cursor-grab lg:inline-flex")}
					aria-label={`Drag ${title}`}
				>
					<BiMove aria-hidden="true"/>
				</button>
				<span className="min-w-0 flex-1 truncate text-sm font-bold text-lvartsmusic-foreground">{title}</span>
				<button type="button" className={iconButton} onClick={() => actions.moveBy(widget.key, -1)} disabled={isFirst} aria-label={`Move ${title} up`} title="Move up">
					<BiChevronUp aria-hidden="true"/>
				</button>
				<button type="button" className={iconButton} onClick={() => actions.moveBy(widget.key, 1)} disabled={isLast} aria-label={`Move ${title} down`} title="Move down">
					<BiChevronDown aria-hidden="true"/>
				</button>
				<button type="button" className={iconButton} onClick={() => actions.moveToOtherColumn(widget.key)} disabled={otherColumnFull} aria-label={`Move ${title} to the other column`} title="Move to other column">
					<BiTransferAlt aria-hidden="true"/>
				</button>
				{hasSettings(widget.key) &&
					<button
						type="button"
						className={cn(iconButton, settingsOpen && "text-lvartsmusic-foreground")}
						onClick={() => setSettingsOpen((open) => !open)}
						aria-expanded={settingsOpen}
						aria-controls={settingsId}
						aria-label={`${title} settings`}
						title="Settings"
					>
						<BiCog aria-hidden="true"/>
					</button>
				}
				<button type="button" className={iconButton} onClick={() => actions.remove(widget.key)} aria-label={`Remove ${title}`} title="Remove">
					<BiX aria-hidden="true"/>
				</button>
			</div>
			{settingsOpen &&
				<div id={settingsId} className="lvartsmusic-card p-3">
					<WidgetSettings widget={widget} onChange={actions.changeSettings}/>
				</div>
			}
			<WidgetPreview result={result} viewer={viewer}/>
		</div>
	);
}

function WidgetPreview({ result, viewer }: { result: WidgetResult<LoadedWidget> | undefined; viewer: User }) {
	if (!result) return <div className="lvartsmusic-card h-32 animate-pulse" aria-hidden="true"/>;

	if (!result.ok) {
		return <WidgetError/>;
	}

	const note = emptyWidgetNote(result.data);
	if (note) return <p className="lvartsmusic-card px-4 py-3 text-sm text-lvartsmusic-muted">{note}</p>;

	return <WidgetView widget={result.data} viewer={viewer}/>;
}
