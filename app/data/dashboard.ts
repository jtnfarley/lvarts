import { prisma } from '@/prisma';
import { layoutFromRows } from '@/lib/dashboard/layout';
import type { DashboardLayout } from '@/lib/models/dashboard';

// Plain read for server components; not a 'use server' file, so it is not an endpoint.
// isDefault is true when the member never saved a layout (or reset it), so they follow DEFAULT_LAYOUT.
export const getDashboardLayout = async (userdetailsid: number): Promise<{ layout: DashboardLayout; isDefault: boolean }> => {
	const rows = await prisma.dashboardwidgets.findMany({
		where: { userdetailsid },
		select: { widgetkey: true, area: true, position: true, config: true },
	});
	return { layout: layoutFromRows(rows), isDefault: rows.length === 0 };
};
