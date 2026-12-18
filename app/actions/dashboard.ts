'use server'

import { isLoggedIn } from '@/app/data/currentUser';
import { prisma } from '@/prisma';
import { claimAiUse, type UsageRules } from '@/lib/aiUsage';
import { parseLayoutForSave, parsePlacedWidget } from '@/lib/dashboard/layout';
import { loadWidget } from '@/lib/dashboard/loadWidget';
import { deleteDashboardRows, replaceDashboardRows } from '@/lib/dashboard/store';
import type { WidgetResult } from '@/lib/dashboard/loadSafely';
import type { LoadedWidget } from '@/lib/models/dashboard';

export type DashboardActionResult = { ok: true } | { ok: false; error: string };
export type WidgetPreviewResult = { ok: true; widget: WidgetResult<LoadedWidget> } | { ok: false; error: string };

// Not AI spending; the same counter keeps one member from hammering these.
const SAVE_LIMITS: UsageRules = { perUserLimit: 200, siteLimit: 50000, windowHours: 24 };
const PREVIEW_LIMITS: UsageRules = { perUserLimit: 1000, siteLimit: 200000, windowHours: 24 };

const SIGN_IN_FIRST = { ok: false, error: 'Please sign in first.' } as const;

export const saveDashboardLayout = async (layout: unknown): Promise<DashboardActionResult> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return SIGN_IN_FIRST;

	const checked = parseLayoutForSave(layout);
	if (!checked.ok) return checked;

	const claim = await claimAiUse('dashboard-save', userdetailsid, SAVE_LIMITS);
	if (!claim.ok) return { ok: false, error: 'You have saved your home page a lot today. Please try again tomorrow.' };

	await replaceDashboardRows(userdetailsid, checked.layout);
	return { ok: true };
};

export const resetDashboardLayout = async (): Promise<DashboardActionResult> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return SIGN_IN_FIRST;

	await deleteDashboardRows(userdetailsid);
	return { ok: true };
};

// The editor's live preview of a widget that was just added or changed.
export const loadWidgetPreview = async (key: unknown, config: unknown): Promise<WidgetPreviewResult> => {
	const viewer = await isLoggedIn();
	const userdetailsid = viewer?.userdetails?.id;
	if (!viewer || !userdetailsid) return SIGN_IN_FIRST;

	const widget = parsePlacedWidget(key, config);
	if (!widget) return { ok: false, error: 'That widget is not available.' };

	const claim = await claimAiUse('widget-preview', userdetailsid, PREVIEW_LIMITS);
	if (!claim.ok) return { ok: false, error: 'Too many previews today. Please try again tomorrow.' };

	return { ok: true, widget: await loadWidget(widget, viewer) };
};

// "Dismiss all" in Heads up: hides every change made until now. Only works once the widget is saved.
export const dismissHeadsUp = async (): Promise<DashboardActionResult> => {
	const userdetailsid = (await isLoggedIn())?.userdetails?.id;
	if (!userdetailsid) return SIGN_IN_FIRST;

	const { count } = await prisma.dashboardwidgets.updateMany({
		where: { userdetailsid, widgetkey: 'headsUp' },
		data: { config: { dismissedBefore: new Date().toISOString() }, updatedat: new Date() },
	});
	return count ? { ok: true } : { ok: false, error: 'Save your layout first, then dismiss.' };
};
