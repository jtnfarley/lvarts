import { prisma } from '@/prisma';
import type { DashboardLayout } from '@/lib/models/dashboard';
import { layoutToRows } from './layout';

// Database writes with no authorization: callers pass the session user's id and a layout
// that has been through parseLayoutForSave. Not a 'use server' file.

// Replaces the member's whole layout in one transaction, so a failed save leaves the old one.
export const replaceDashboardRows = async (userdetailsid: number, layout: DashboardLayout): Promise<void> => {
	const rows = layoutToRows(layout).map((row) => ({ ...row, userdetailsid }));
	await prisma.$transaction([
		prisma.dashboardwidgets.deleteMany({ where: { userdetailsid } }),
		prisma.dashboardwidgets.createMany({ data: rows }),
	]);
};

// With no rows the member gets the default layout again.
export const deleteDashboardRows = async (userdetailsid: number): Promise<void> => {
	await prisma.dashboardwidgets.deleteMany({ where: { userdetailsid } });
};
