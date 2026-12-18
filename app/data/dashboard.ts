import { prisma } from '@/prisma';
import { layoutFromRows } from '@/lib/dashboard/layout';
import type { DashboardLayout } from '@/lib/models/dashboard';

// Plain read for server components; not a 'use server' file, so it is not an endpoint.
export const getDashboardLayout = async (userdetailsid: number): Promise<DashboardLayout> => {
	const rows = await prisma.dashboardwidgets.findMany({
		where: { userdetailsid },
		select: { widgetkey: true, area: true, position: true, config: true },
	});
	return layoutFromRows(rows);
};
