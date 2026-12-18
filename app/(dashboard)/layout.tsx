import { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/app/data/currentUser";
import { hasCompleteProfile } from "@/lib/auth/hasCompleteProfile";
import MemberChrome from "@/components/layout/MemberChrome";

export const metadata: Metadata = {
  title: "Lehigh Valley Arts & Music",
  description: "Lehigh Valley Arts Community Social Media",
};

// /home lives outside the (root) group because its side columns are the member's own
// widgets (app/(dashboard)/home/page.tsx), not the fixed sidebars every other page has.
export default async function DashboardLayout({
  	children,
}: Readonly<{
  	children: React.ReactNode;
}>) {
	const user = await currentUser();

	if (!hasCompleteProfile(user)) redirect("/profile");

	return <MemberChrome user={user}>{children}</MemberChrome>;
}
