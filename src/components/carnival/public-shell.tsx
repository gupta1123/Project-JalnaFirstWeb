"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Cookies from "js-cookie";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { AppearanceControls } from "@/components/AppearanceControls";
import { useLanguage } from "@/components/LanguageProvider";
import { carnivalSWRConfig, getCarnivalMe } from "@/lib/carnival/api";

export function CarnivalPublicShell({
  children,
  embedded = false,
}: {
  children: ReactNode;
  embedded?: boolean;
}) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(!!Cookies.get("ss_token")), [pathname]);
  const me = useSWR(
    signedIn ? "carnival-me" : null,
    getCarnivalMe,
    carnivalSWRConfig,
  );
  if (embedded) {
    const tabs = [
      { href: "/sports-fest", label: "Explore sports", active: pathname === "/sports-fest" },
      { href: "/sports-fest/draws", label: "Fixtures & results", active: pathname === "/sports-fest/draws" },
      { href: "/sports-fest/my-registrations", label: "My registrations", active: pathname.startsWith("/sports-fest/my-registrations") },
    ];
    return (
      <div className="space-y-6">
        <nav aria-label="Sports Fest" className="flex flex-wrap items-center gap-1 border-b pb-3">
          {tabs.map((tab) => (
            <Button key={tab.href} variant={tab.active ? "secondary" : "ghost"} size="sm" asChild>
              <Link href={tab.href} aria-current={tab.active ? "page" : undefined}>
                {tab.label}
              </Link>
            </Button>
          ))}
        </nav>
        {children}
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            className="flex items-center gap-3 font-semibold"
            href="/sports-fest"
          >
            <span className="flex size-8 items-center justify-center overflow-hidden rounded-lg">
              <Image
                src="/MyJalna.png"
                width={32}
                height={32}
                alt="My Jalna"
                className="object-contain"
              />
            </span>
            <span>
              my Jalna
              <span className="block text-xs font-normal text-muted-foreground">
                Sports Fest 2027 · Season 1.0
              </span>
            </span>
          </Link>
          <AppearanceControls lang={lang} />
          <nav
            aria-label="Sports Fest"
            className="flex w-full flex-wrap items-center gap-1 border-t pt-3"
          >
            <Button
              variant={pathname === "/sports-fest" ? "secondary" : "ghost"}
              size="sm"
              asChild
            >
              <Link
                href="/sports-fest"
                aria-current={pathname === "/sports-fest" ? "page" : undefined}
              >
                Explore sports
              </Link>
            </Button>
            <Button
              variant={
                pathname === "/sports-fest/draws" ? "secondary" : "ghost"
              }
              size="sm"
              asChild
            >
              <Link href="/sports-fest/draws">Fixtures & results</Link>
            </Button>
            <Button
              variant={
                pathname.startsWith("/sports-fest/my-registrations")
                  ? "secondary"
                  : "ghost"
              }
              size="sm"
              asChild
            >
              <Link href="/sports-fest/my-registrations">My registrations</Link>
            </Button>
            {me.data?.admin && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/events">Events admin</Link>
              </Button>
            )}
            {signedIn && (
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  try {
                    await fetch("/logout", { method: "POST" });
                  } catch {
                    /* Clear the local bearer session even if the request fails. */
                  } finally {
                    Cookies.remove("ss_token");
                    window.location.href = "/sports-fest";
                  }
                }}
              >
                Sign out
              </Button>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      <footer className="mt-6 border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-muted-foreground sm:px-6">
          <span>Jalna First Citizen Forum · My Jalna</span>
          <Link href="/dashboard" className="underline underline-offset-4">
            My Jalna dashboard
          </Link>
          <span>Powered by Nyx Solutions</span>
        </div>
      </footer>
    </div>
  );
}
