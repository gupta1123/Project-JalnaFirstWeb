import type { Metadata } from "next";
import { cookies } from "next/headers";
import { CarnivalPublicShell } from "@/components/carnival/public-shell";
import { CarnivalDashboardFrame } from "@/components/carnival/dashboard-frame";
import { LanguageProvider } from "@/components/LanguageProvider";
export const metadata: Metadata = {
  title: "Jalna Sports Fest 2027",
  description:
    "Explore sports, register athletes and teams, and track your Jalna Sports Fest entry.",
};
export default async function SportsFestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Signed-in users get the dashboard sidebar; visitors keep the public shell.
  const signedIn = Boolean((await cookies()).get("ss_token")?.value);
  return (
    <LanguageProvider>
      {signedIn ? (
        <CarnivalDashboardFrame>{children}</CarnivalDashboardFrame>
      ) : (
        <CarnivalPublicShell>{children}</CarnivalPublicShell>
      )}
    </LanguageProvider>
  );
}
