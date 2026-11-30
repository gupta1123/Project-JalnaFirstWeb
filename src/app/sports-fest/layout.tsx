import type { Metadata } from "next";
import { CarnivalPublicShell } from "@/components/carnival/public-shell";
import { LanguageProvider } from "@/components/LanguageProvider";
export const metadata: Metadata = {
  title: "Jalna Sports Fest 2027",
  description:
    "Explore sports, register athletes and teams, and track your Jalna Sports Fest entry.",
};
export default function SportsFestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LanguageProvider><CarnivalPublicShell>{children}</CarnivalPublicShell></LanguageProvider>;
}
