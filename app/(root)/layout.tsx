import {currentUser} from "@/app/data/currentUser";
import { Metadata } from "next";
import LeftSidebar from "@/components/layout/LeftSidebar";
import RightSidebar from "@/components/layout/RightSidebar";
import MemberChrome from "@/components/layout/MemberChrome";

export const metadata: Metadata = {
  title: "Lehigh Valley Arts & Music",
  description: "Lehigh Valley Arts Community Social Media",
};

export default async function RootLayout({
  	children,
}: Readonly<{
  	children: React.ReactNode;
}>) {

	const user = await currentUser();

	return (
		<MemberChrome user={user}>
			<LeftSidebar currentUser={user} theme="lvartsmusic"/>
			<section className="main-container">
				<div className="flex flex-col min-h-screen w-full ">
					{children}
				</div>
			</section>
			<RightSidebar/>
		</MemberChrome>
	);
}
