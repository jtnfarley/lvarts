import { prisma } from '@/prisma';
import type User from '@/lib/models/user';
import type { WidgetData } from '@/lib/models/dashboard';

// Moved unchanged from components/RecUsers.tsx. The browser shuffles the list and shows five.
export const loadWhoToFollow = async (viewer: User): Promise<WidgetData['whoToFollow']> => {
	const userdetailsid = viewer.userdetails?.id;
	const userdetailsCount = await prisma.userdetails.count();
	if (!userdetailsCount) return [];

	const lessLocalUser = userdetailsCount - 1; //remove logged-in user
	let skip = Math.floor(Math.random() * (lessLocalUser));
	const take = lessLocalUser;

	if (skip > userdetailsCount - take) skip = Math.floor(Math.random() * (userdetailsCount - take));

	return prisma.userdetails.findMany({
		take,
		skip,
		where: {
			id: {
				not: userdetailsid
			}
		}
	});
};
