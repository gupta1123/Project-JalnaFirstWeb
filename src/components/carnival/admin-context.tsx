"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  CalendarDays,
  ClipboardList,
  ExternalLink,
  History,
  MapPin,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import {
  carnivalSWRConfig,
  getAdminWorkspace,
  getCarnivalMe,
  getPublicCarnival,
} from "@/lib/carnival/api";
import type { AdminWorkspace, PublicCarnival } from "@/lib/carnival/types";
import { cn } from "@/lib/utils";
import { Busy, Empty, ErrorPanel } from "./shared";
import { Button } from "@/components/ui/button";
import {
  countdownParts,
  eventMilestones,
  eventPhase,
  stageOf,
  useNow,
  type Phase,
} from "./event-insights";
import { useEventsT } from "./i18n";

export const EVENTS_ROOT = "/events";

type AdminContextValue = {
  workspace: AdminWorkspace;
  publicData: PublicCarnival;
  refresh: () => Promise<void>;
};
const AdminContext = createContext<AdminContextValue | null>(null);

export function CarnivalAdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useSWR("carnival-me", getCarnivalMe, carnivalSWRConfig);
  const data = useSWR(
    me.data?.admin ? "carnival-admin" : null,
    getAdminWorkspace,
    carnivalSWRConfig,
  );
  const info = useSWR("carnival-public", getPublicCarnival, carnivalSWRConfig);
  const { t } = useEventsT();
  if (me.error)
    return (
      <ErrorPanel
        error={me.error}
        loginPath={EVENTS_ROOT}
        retry={() => void me.mutate()}
      />
    );
  if (!me.data) return <Busy label={t("layout.loading")} />;
  if (!me.data.admin)
    return (
      <Empty
        title={t("layout.noAccess")}
        description={t("layout.noAccessHint")}
      >
        <Button asChild variant="outline">
          <Link href="/sports-fest">{t("layout.viewPublic")}</Link>
        </Button>
      </Empty>
    );
  if (data.error || info.error)
    return (
      <ErrorPanel
        error={data.error || info.error}
        retry={() => {
          void data.mutate();
          void info.mutate();
        }}
      />
    );
  if (!data.data || !info.data) return <Busy label={t("layout.loading")} />;

  const refresh = async () => {
    await Promise.all([data.mutate(), info.mutate(), me.mutate()]);
  };
  const needsReview = data.data.registrations.filter(
    (entry) => stageOf(entry) === "review",
  ).length;
  const tabs: Array<{
    href: string;
    label: string;
    icon: LucideIcon;
    count?: number;
  }> = [
    {
      href: EVENTS_ROOT,
      label: t("nav.overview"),
      icon: ClipboardList,
      count: needsReview || undefined,
    },
    { href: `${EVENTS_ROOT}/athletes`, label: t("nav.athletes"), icon: Users },
    {
      href: `${EVENTS_ROOT}/categories`,
      label: t("nav.categories"),
      icon: SlidersHorizontal,
    },
    {
      href: `${EVENTS_ROOT}/draws`,
      label: t("nav.draws"),
      icon: Swords,
      count: data.data.brackets.length || undefined,
    },
    {
      href: `${EVENTS_ROOT}/policy`,
      label: t("nav.policy"),
      icon: ShieldCheck,
    },
    { href: `${EVENTS_ROOT}/audit`, label: t("nav.activity"), icon: History },
  ];
  const isActive = (href: string) =>
    href === EVENTS_ROOT
      ? pathname === href || pathname.startsWith(`${EVENTS_ROOT}/registrations/`)
      : pathname === href;

  return (
    <AdminContext.Provider
      value={{ workspace: data.data, publicData: info.data, refresh }}
    >
      <div className="space-y-6">
        <EventHero event={info.data.event} onRefresh={refresh} />
        <nav
          aria-label={t("nav.aria")}
          className="sticky top-0 z-20 -mx-2 border-b bg-background/85 px-2 backdrop-blur supports-[backdrop-filter]:bg-background/70"
        >
          <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {tabs.map((tab) => {
              const active = isActive(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 rounded-t-md",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <tab.icon className="size-4" />
                  {tab.label}
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        "min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums leading-5",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-colors",
                      active ? "bg-primary" : "bg-transparent",
                    )}
                  />
                </Link>
              );
            })}
          </div>
        </nav>
        {children}
      </div>
    </AdminContext.Provider>
  );
}

export function useCarnivalAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error("Events admin context is missing.");
  return context;
}

/* ------------------------------------------------------------------ */
/* Hero: event identity, live phase, countdown and milestone track     */
/* ------------------------------------------------------------------ */

const PHASE_STYLES: Record<Phase, { dot: string; chip: string }> = {
  open: {
    dot: "bg-status-ok",
    chip: "border-status-ok/30 bg-status-ok/10 text-status-ok",
  },
  live: {
    dot: "bg-destructive",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  upcoming: {
    dot: "bg-status-info",
    chip: "border-status-info/30 bg-status-info/10 text-status-info",
  },
  closed: {
    dot: "bg-status-warn",
    chip: "border-status-warn/30 bg-status-warn/10 text-status-warn",
  },
  concluded: {
    dot: "bg-muted-foreground",
    chip: "border-border bg-muted text-muted-foreground",
  },
};

function EventHero({
  event,
  onRefresh,
}: {
  event: PublicCarnival["event"];
  onRefresh: () => Promise<void>;
}) {
  const now = useNow();
  const { t, date, content } = useEventsT();
  const [refreshing, setRefreshing] = useState(false);
  const { phase, next } = eventPhase(event, now);
  const style = PHASE_STYLES[phase];
  const countdown = next ? countdownParts(next.at - now) : null;
  const venue = [event.venue?.name, event.venue?.city]
    .filter(Boolean)
    .map((part) => content(part))
    .join(", ");
  const pulsing = phase === "open" || phase === "live";

  return (
    <section className="relative overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm">
      {/* Accent glow follows the user's chosen accent colour. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklch,var(--primary)_16%,transparent),transparent_60%)]"
      />
      <TrackLanes />
      <div className="relative grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-8">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 font-medium",
                style.chip,
              )}
            >
              <span className="relative flex size-2">
                {pulsing && (
                  <span
                    className={cn(
                      "absolute inline-flex size-full animate-ping rounded-full opacity-60",
                      style.dot,
                    )}
                  />
                )}
                <span
                  className={cn("relative inline-flex size-2 rounded-full", style.dot)}
                />
              </span>
              {t(`phase.${phase}`)}
            </span>
          </div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
            {content(event.title)}
          </h1>
          <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {(event.dates?.start || event.dates?.end) && (
              <div className="flex items-center gap-1.5">
                <CalendarDays className="size-4" />
                <dt className="sr-only">{t("hero.dates")}</dt>
                <dd>
                  {date(event.dates?.start)} – {date(event.dates?.end)}
                </dd>
              </div>
            )}
            {venue && (
              <div className="flex items-center gap-1.5">
                <MapPin className="size-4" />
                <dt className="sr-only">{t("hero.venue")}</dt>
                <dd>{venue}</dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href="/sports-fest">
                <ExternalLink className="size-4" />
                {t("hero.publicSite")}
              </Link>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={t("hero.refresh")}
              title={t("hero.refresh")}
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                try {
                  await onRefresh();
                } finally {
                  setRefreshing(false);
                }
              }}
            >
              <RefreshCw
                className={cn("size-4", refreshing && "animate-spin")}
              />
            </Button>
          </div>
        </div>

        {next && countdown && (
          <div className="rounded-xl border bg-background/70 p-4 backdrop-blur-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t(`countdown.${next.key}`)}
            </p>
            <div
              className="mt-3 flex items-end gap-2"
              role="timer"
              aria-label={`${t(`countdown.${next.key}`)} ${t("hero.timer", countdown)}`}
            >
              <ScoreDigit value={countdown.days} unit={t("unit.days")} wide />
              <span className="pb-6 text-2xl font-light text-muted-foreground">
                :
              </span>
              <ScoreDigit value={countdown.hours} unit={t("unit.hours")} />
              <span className="pb-6 text-2xl font-light text-muted-foreground">
                :
              </span>
              <ScoreDigit value={countdown.minutes} unit={t("unit.minutes")} />
            </div>
          </div>
        )}
      </div>
      <MilestoneTrack event={event} now={now} />
    </section>
  );
}

function ScoreDigit({
  value,
  unit,
  wide,
}: {
  value: number;
  unit: string;
  wide?: boolean;
}) {
  return (
    <div className="grid justify-items-center gap-1">
      <span
        className={cn(
          "rounded-lg bg-foreground px-2 py-1.5 text-center font-mono text-3xl font-semibold tabular-nums leading-none text-background shadow-inner sm:text-4xl",
          wide ? "min-w-[3.5ch]" : "min-w-[2.5ch]",
        )}
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {unit}
      </span>
    </div>
  );
}

/** Stepper of registration and competition milestones, filled up to today. */
function MilestoneTrack({
  event,
  now,
}: {
  event: PublicCarnival["event"];
  now: number;
}) {
  const { t, locale } = useEventsT();
  const milestones = eventMilestones(event);
  if (milestones.length < 2) return null;
  // Fill each connector by the share of its interval that has elapsed.
  const segmentFill = (index: number) => {
    const from = milestones[index].at;
    const to = milestones[index + 1].at;
    if (now <= from) return 0;
    if (now >= to) return 100;
    return ((now - from) / (to - from)) * 100;
  };
  return (
    <div className="relative border-t bg-muted/30 px-6 py-5 lg:px-8">
      <ol
        className="grid gap-y-4"
        style={{
          gridTemplateColumns: `repeat(${milestones.length}, minmax(0, 1fr))`,
        }}
      >
        {milestones.map((milestone, index) => {
          const done = now >= milestone.at;
          const last = index === milestones.length - 1;
          return (
            <li key={milestone.key} className="relative min-w-0 pr-2">
              {!last && (
                <div
                  aria-hidden="true"
                  className="absolute left-3 right-0 top-[5px] h-0.5 overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-700"
                    style={{ width: `${segmentFill(index)}%` }}
                  />
                </div>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative block size-3 rounded-full border-2",
                  done
                    ? "border-primary bg-primary"
                    : "border-muted-foreground/40 bg-background",
                )}
              />
              <p
                className={cn(
                  "mt-2 truncate text-xs font-medium",
                  done ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="sm:hidden">
                  {t(`milestone.${milestone.key}.short`)}
                </span>
                <span className="hidden sm:inline">
                  {t(`milestone.${milestone.key}`)}
                </span>
              </p>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                {new Intl.DateTimeFormat(locale, {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  year: "2-digit",
                }).format(milestone.at)}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Decorative running-track lanes in the hero's corner. */
function TrackLanes() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 240"
      className="pointer-events-none absolute -right-24 -top-16 hidden h-[22rem] w-[36rem] text-foreground opacity-[0.06] md:block"
      fill="none"
    >
      {[0, 1, 2, 3, 4, 5].map((lane) => (
        <rect
          key={lane}
          x={40 + lane * 18}
          y={20 + lane * 18}
          width={320 - lane * 36}
          height={200 - lane * 36}
          rx={100 - lane * 18}
          stroke="currentColor"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
