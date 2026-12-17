import Link from 'next/link';
import { BiSolidBadgeCheck } from 'react-icons/bi';
import Avatar from '@/components/shared/Avatar';
import { isPageType, PAGE_TYPES, pageImageUrl } from '@/lib/pages/pageTypes';
import type { PageResult } from '@/lib/searchPages';

export const pageResultDetail = (page: PageResult): string =>
    [isPageType(page.type) ? PAGE_TYPES[page.type] : 'Page', page.homearea].filter(Boolean).join(' · ');

export default function PageResults(props: { pages: PageResult[] }) {
    return (
        <ul className="lvartsmusic-card divide-y divide-black/5 dark:divide-white/10">
            {props.pages.map((page) => (
                <li key={page.id}>
                    <Link href={`/p/${page.handle}`} className="flex min-w-0 items-center gap-3 px-4 py-3">
                        <Avatar imageUrl={pageImageUrl(page.id, page.avatar)} displayName={page.name} handle={page.handle} size="md" />
                        <div className="min-w-0">
                            <div className="flex items-center gap-1 truncate font-bold text-lvartsmusic-foreground">
                                {page.name}
                                {page.verified && <BiSolidBadgeCheck className="shrink-0 text-sky-500" title="Verified" aria-label="Verified" />}
                            </div>
                            <div className="truncate text-sm text-lvartsmusic-muted">@{page.handle} · {pageResultDetail(page)}</div>
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
