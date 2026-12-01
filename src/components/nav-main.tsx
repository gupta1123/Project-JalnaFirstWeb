"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { tr } from "@/lib/i18n";

export type NavItem = {
  titleKey: string;
  url: string;
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** Custom active test; defaults to an exact match of `url`. */
  match?: (pathname: string) => boolean;
  items?: Array<{
    titleKey: string;
    url: string;
    icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    /** Custom active test; defaults to exact match or sub-path of `url`. */
    match?: (pathname: string) => boolean;
  }>;
};

const isChildActive = (
  child: NonNullable<NavItem["items"]>[number],
  pathname: string,
) =>
  child.match
    ? child.match(pathname)
    : pathname === child.url || pathname.startsWith(`${child.url}/`);

function NavGroup({ item, lang, pathname }: { item: NavItem; lang: "en" | "hi" | "mr"; pathname: string }) {
  const children = item.items ?? [];
  const hasActiveChild = children.some((c) => isChildActive(c, pathname));
  const [open, setOpen] = React.useState(hasActiveChild);
  React.useEffect(() => {
    if (hasActiveChild) setOpen(true);
  }, [hasActiveChild]);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        isActive={hasActiveChild}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {item.icon ? <item.icon className="size-4" /> : null}
        <span>{tr(lang, item.titleKey)}</span>
        <ChevronRight className={`ml-auto size-4 transition-transform ${open ? "rotate-90" : ""}`} />
      </SidebarMenuButton>
      {open && (
        <SidebarMenuSub>
          {children.map((child) => (
            <SidebarMenuSubItem key={child.url}>
              <SidebarMenuSubButton asChild isActive={isChildActive(child, pathname)}>
                <Link href={child.url}>
                  {child.icon ? <child.icon className="size-4" /> : null}
                  <span>{tr(lang, child.titleKey)}</span>
                </Link>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  );
}

export function NavMain({ items, lang }: { items: NavItem[]; lang: "en" | "hi" | "mr" }) {
  const pathname = usePathname();
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{tr(lang, "sidebar.nav.main")}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) =>
            item.items?.length ? (
              <NavGroup key={item.titleKey} item={item} lang={lang} pathname={pathname} />
            ) : (
            <SidebarMenuItem key={item.titleKey}>
              <SidebarMenuButton asChild isActive={item.match ? item.match(pathname) : pathname === item.url}>
                <Link href={item.url}>
                  {item.icon ? <item.icon className="size-4" /> : null}
                  <span>{tr(lang, item.titleKey)}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            ),
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

