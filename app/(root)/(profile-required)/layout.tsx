import { currentUser } from "@/app/data/currentUser";
import { hasCompleteProfile } from "@/lib/auth/hasCompleteProfile";
import { redirect } from "next/navigation";

export default async function ProfileRequiredLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await currentUser();

  if (!hasCompleteProfile(user)) {
    redirect("/profile");
  }

  return <>{children}</>;
}
