import Link from 'next/link';
import { isPageType, PAGE_TYPES } from '@/lib/pages/pageTypes';
import { approveClaim, linkPageVenue, linkPageVenueById, rejectClaim, setPageVerified } from './actions';
import { getAdminPages, getOpenClaims, getVenueCandidates, type AdminPage, type AdminVenue } from './data';

export const dynamic = 'force-dynamic';

const typeLabel = (type: string) => (isPageType(type) ? PAGE_TYPES[type] : type);

const venueLabel = (venue: AdminVenue) => [venue.venuename, venue.address, venue.cities?.city].filter(Boolean).join(', ');

async function VenueLink({ page }: { page: AdminPage }) {
	if (page.venues) {
		return (
			<div className="flex flex-wrap items-center gap-2 text-sm">
				Linked to venue {page.venues.id}: {venueLabel(page.venues)}
				<form action={linkPageVenue.bind(null, page.id, null)}>
					<button type="submit" className="rounded border px-2 py-1 text-xs">Unlink</button>
				</form>
			</div>
		);
	}

	const candidates = await getVenueCandidates(page.name);
	return (
		<div className="flex flex-col gap-2 text-sm">
			<span className="opacity-70">Not linked to a venue record, so its events don&apos;t show on the page.</span>
			<div className="flex flex-wrap gap-2">
				{candidates.map((venue) => (
					<form key={venue.id} action={linkPageVenue.bind(null, page.id, venue.id)}>
						<button type="submit" className="rounded border px-2 py-1 text-xs">Link to {venue.id}: {venueLabel(venue)}</button>
					</form>
				))}
			</div>
			<form action={linkPageVenueById.bind(null, page.id)} className="flex items-center gap-2">
				<input name="venueid" inputMode="numeric" placeholder="Venue id" className="w-28 rounded border px-2 py-1 text-xs" />
				<button type="submit" className="rounded border px-2 py-1 text-xs">Link</button>
			</form>
		</div>
	);
}

export default async function AdminPagesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
	const { q = '' } = await searchParams;
	const [claims, pages] = await Promise.all([getOpenClaims(), getAdminPages(q)]);

	return (
		<div className="mx-auto flex max-w-5xl flex-col gap-6 p-5">
			<h1 className="text-2xl">Pages</h1>

			<section className="flex flex-col gap-3">
				<h2 className="text-lg font-medium">Claims ({claims.length})</h2>
				{claims.length === 0 ? (
					<p className="text-sm opacity-70">No open claims.</p>
				) : (
					<ul className="flex flex-col gap-3">
						{claims.map((claim) => (
							<li key={claim.id} className="flex flex-col gap-2 rounded border bg-white p-4 text-sm">
								<div>
									<Link href={`/user/${claim.userdetails.handle}`} target="_blank" className="link">@{claim.userdetails.handle}</Link>
									{' '}wants to own{' '}
									<Link href={`/p/${claim.pages.handle}`} target="_blank" className="link">{claim.pages.name}</Link>
									{' '}({typeLabel(claim.pages.type)}) · {claim.createdat.toLocaleString('en-US', { timeZone: 'America/New_York' })}
								</div>
								{/* Plain text only: the member's message is never rendered as HTML. */}
								<p className="whitespace-pre-wrap">{claim.message ? `“${claim.message}”` : '(no message)'}</p>
								<div className="flex flex-wrap items-center gap-2">
									<form action={approveClaim.bind(null, claim.id)} className="flex items-center gap-2">
										<label className="flex items-center gap-1"><input type="checkbox" name="verified" /> Also verify</label>
										<button type="submit" className="rounded border border-green-700 px-3 py-1.5 text-green-800">Approve</button>
									</form>
									<form action={rejectClaim.bind(null, claim.id)}>
										<button type="submit" className="rounded border px-3 py-1.5">Reject</button>
									</form>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="text-lg font-medium">{q ? `Pages matching “${q}”` : 'Newest pages'}</h2>
				<form className="flex gap-2">
					<input name="q" defaultValue={q} placeholder="Name or handle" className="rounded border px-3 py-1.5 text-sm" />
					<button type="submit" className="rounded border px-3 py-1.5 text-sm">Search</button>
				</form>
				<ul className="flex flex-col gap-3">
					{pages.map((page) => (
						<li key={page.id} className="flex flex-col gap-2 rounded border bg-white p-4">
							<div className="flex flex-wrap items-center gap-2 text-sm">
								<Link href={`/p/${page.handle}`} target="_blank" className="link font-semibold">{page.name}</Link>
								<span className="opacity-70">@{page.handle} · {typeLabel(page.type)} · {page.claimed ? `${page._count.pagemanagers} managing` : 'placeholder'}</span>
								{page.verified && <span className="rounded bg-sky-500/20 px-2 py-0.5 text-sky-800">Verified</span>}
								<form action={setPageVerified.bind(null, page.id, !page.verified)}>
									<button type="submit" className="rounded border px-2 py-1 text-xs">{page.verified ? 'Remove verified' : 'Verify'}</button>
								</form>
							</div>
							{page.type === 'venue' && <VenueLink page={page} />}
						</li>
					))}
				</ul>
			</section>
		</div>
	);
}
