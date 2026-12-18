import Image from "next/image";
import Link from "next/link";
import type { WidgetData } from "@/lib/models/dashboard";

export default function LikedArtView({ data: items }: { data: WidgetData['likedArt'] }) {
	return (
		<section className="lvartsmusic-card">
			<h2 className="px-4 pt-3 text-xl font-extrabold text-lvartsmusic-foreground">Liked art</h2>
			{items.length ?
				<ul className="grid grid-cols-3 gap-1 p-3">
					{items.map((item) => {
						const creditHref = item.credit.kind === 'page' ? `/p/${item.credit.handle}` : `/user/${item.credit.handle}`;
						return (
							<li key={item.postId}>
								<figure>
									<Link href={`/post/${item.postId}`} className="relative block aspect-square overflow-hidden rounded-md bg-black/10">
										{/* next/image serves a small resized copy, as the gallery does. */}
										<Image src={item.imageUrl} alt={`Image by ${item.credit.name}`} fill sizes="120px" className="object-cover"/>
									</Link>
									<figcaption className="truncate pt-0.5 text-[11px] text-lvartsmusic-muted">
										<Link href={creditHref} className="hover:underline">{item.credit.name}</Link>
									</figcaption>
								</figure>
							</li>
						);
					})}
				</ul>
				:
				<p className="px-4 py-3 text-sm text-lvartsmusic-muted">
					Like image posts in the feed or the <Link href="/gallery" className="link">gallery</Link> to fill this wall.
				</p>
			}
		</section>
	);
}
