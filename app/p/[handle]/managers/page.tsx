import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/app/data/currentUser';
import { getPageByHandle, getPageManagers } from '@/app/data/pages';
import PageManagersPanel from '@/components/Pages/PageManagersPanel';
import { canManagePage } from '@/lib/auth/canManagePage';
import { loadPlanKey, planLimit } from '@/lib/plans/quota';
import { PLANS } from '@/lib/plans/plans';

export default async function PageManagers({ params }: { params: Promise<{ handle: string }> }) {
	const user = await currentUser();
	const page = await getPageByHandle((await params).handle);
	const viewerId = user.userdetails?.id;
	if (!page || viewerId === undefined || !(await canManagePage(viewerId, page.id))) notFound();

	const [managers, isOwner] = await Promise.all([getPageManagers(page.id), canManagePage(viewerId, page.id, true)]);
	// How many managers the page may have follows its owner's plan.
	const ownerId = managers.find((manager) => manager.role === 'owner')?.userdetailsid;
	const ownerPlan = ownerId === undefined ? 'free' : await loadPlanKey(ownerId);

	return (
		<div className='flex flex-col gap-5'>
			<h1 className='text-2xl font-bold'>Who manages <Link href={`/p/${page.handle}`}>{page.name}</Link></h1>
			<p className='text-sm text-lvartsmusic-muted'>
				Managers can edit the page. Only the owner can add or remove managers, or delete it.
				On the owner’s {PLANS[ownerPlan].name} plan this page can have up to {planLimit(ownerPlan, 'manager')} managers besides the owner.
			</p>
			<section className='lvartsmusic-card p-5'>
				<PageManagersPanel pageId={page.id} pageName={page.name} managers={managers} viewerId={viewerId} isOwner={isOwner}/>
			</section>
		</div>
	);
}
