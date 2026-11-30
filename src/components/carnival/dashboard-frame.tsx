"use client";

import type { ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Topbar } from "@/components/Topbar";
import { CarnivalPublicShell } from "@/components/carnival/public-shell";

/** Signed-in view of Sports Fest: same sidebar and top bar as the dashboard. */
export function CarnivalDashboardFrame({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <div className="min-h-screen w-full flex">
        <AppSidebar />
        <div className="flex flex-1 min-h-screen min-w-0 flex-col">
          <Topbar />
          <main className="p-6 flex-1">
            <div className="mx-auto max-w-6xl">
              <CarnivalPublicShell embedded>{children}</CarnivalPublicShell>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
