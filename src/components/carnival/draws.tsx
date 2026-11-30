"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ChevronRight, MoreHorizontal, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { carnivalAction, carnivalSWRConfig, errorMessage, getPublicCarnival } from "@/lib/carnival/api";
import { playerName, textValue } from "@/lib/carnival/model";
import { drawMatches, type DrawMatch } from "@/lib/carnival/draws";
import type { CategoryRule, JsonRecord } from "@/lib/carnival/types";
import { cn } from "@/lib/utils";
import { EVENTS_ROOT, useCarnivalAdmin } from "./admin-context";
import { BracketView } from "./draw-bracket";
import { ResultPanel } from "./draw-result";
import { drawBlocker, drawReadiness, drawStatus, hasTimetable, playableCount, resultCount, type DrawStatus } from "./draw-state";
import { useEventsT } from "./i18n";
import { Busy, Empty, ErrorPanel, Field, NativeSelect } from "./shared";

const STORED = "carnival.draws.category";
const STYLES: Record<DrawStatus, string> = {
  published: "border-status-ok/30 bg-status-ok/10 text-status-ok",
  draft: "border-status-info/30 bg-status-info/10 text-status-info",
  ready: "border-primary/40 bg-primary/10 text-foreground",
  review: "border-status-warn/30 bg-status-warn/10 text-status-warn",
  payment: "border-status-warn/30 bg-status-warn/10 text-status-warn",
  waiting: "border-border text-muted-foreground",
  manual: "border-dashed border-border text-muted-foreground",
};

function Tag({ status, small }: { status: DrawStatus; small?: boolean }) {
  const { t } = useEventsT();
  return (
    <span className={cn("shrink-0 rounded-full border font-medium", small ? "px-1.5 text-[11px] leading-5" : "px-2.5 py-0.5 text-xs", STYLES[status])}>
      {t(`draws.status.${status}`)}
    </span>
  );
}

type Kind = "draw" | "schedule" | "publish" | "hide" | "clearDraw";

export function AdminDraws() {
  const { workspace, publicData, refresh } = useCarnivalAdmin();
  const { t, content, eventLabel } = useEventsT();
  const categories = publicData.sports.flatMap((sport) => sport.categories);

  const infoFor = (category: CategoryRule) => {
    const bracket = workspace.brackets.find((item) => item.event === category.event);
    const readiness = drawReadiness(workspace.registrations.filter((entry) => entry.event === category.event));
    const manual = category.format === "manual";
    return {
      bracket,
      readiness,
      manual,
      status: drawStatus({ manual, hasDraw: Boolean(bracket), published: bracket?.published === true, readiness }),
    };
  };

  // Opens where you left off; otherwise on the first category that has something to do.
  const [event, setEvent] = useState(() => {
    const stored = typeof window === "undefined" ? "" : window.sessionStorage.getItem(STORED);
    if (stored && categories.some((c) => c.event === stored)) return stored;
    for (const wanted of ["draft", "published", "ready", "review", "payment"] as DrawStatus[]) {
      const found = categories.find((c) => infoFor(c).status === wanted);
      if (found) return found.event;
    }
    return categories[0]?.event ?? "";
  });
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string[]>(() => [event.split("|")[0]]);
  const [dialog, setDialog] = useState<Kind | null>(null);
  const [selected, setSelected] = useState<DrawMatch | null>(null);
  const [courts, setCourts] = useState("1");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const category = categories.find((c) => c.event === event);
  if (!category) return <Empty title={t("draws.noCategories")} />;
  const { bracket, readiness, manual, status } = infoFor(category);
  const sportName = event.split("|")[0];
  const areas = workspace.catalog?.find((s) => s.name === sportName)?.defaults?.playingAreas ?? 1;
  const names = Object.fromEntries(
    workspace.registrations.map((entry) => [entry.id, entry.name || entry.athletes.map(playerName).join(" & ") || entry.id]),
  );
  const matches = bracket ? drawMatches(bracket, names) : [];
  const timed = hasTimetable(matches);
  const played = resultCount(matches);
  const published = bracket?.published === true;
  const risky = published || played > 0;
  const blocker = drawBlocker(readiness);

  const choose = (next: string) => {
    setEvent(next);
    window.sessionStorage.setItem(STORED, next);
  };
  const openDialog = (kind: Kind) => {
    setCourts(String(areas));
    setReason("");
    setError("");
    setDialog(kind);
  };
  const courtsOk = Number.isInteger(Number(courts)) && Number(courts) >= 1 && Number(courts) <= 16;
  const blocked = (dialog === "schedule" && !courtsOk) || (dialog === "clearDraw" && risky && !reason.trim());

  async function confirm() {
    if (!dialog || blocked) return;
    setBusy(true);
    setError("");
    const payload: Record<Kind, [string, JsonRecord]> = {
      draw: ["draw", {}],
      schedule: ["schedule", { courts: Number(courts), ...(risky ? { acknowledge: true } : {}) }],
      publish: ["publish", { published: true }],
      hide: ["publish", { published: false }],
      clearDraw: ["clearDraw", { ...(risky ? { acknowledge: true } : {}) }],
    };
    const [action, body] = payload[dialog];
    try {
      await carnivalAction(action, { event, ...body, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      await refresh();
      toast.success(t(`draws.done.${dialog}`));
      setDialog(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const needle = query.trim().toLowerCase();
  const matchesQuery = (value: string) => value.toLowerCase().includes(needle) || content(value).toLowerCase().includes(needle);
  const visible = publicData.sports
    .map((sport) => ({
      sport,
      list: !needle || matchesQuery(sport.name) ? sport.categories : sport.categories.filter((c) => matchesQuery(c.name)),
    }))
    .filter((item) => item.list.length > 0);

  let next: { hint: string; action?: ReactNode };
  if (!bracket) {
    const hint = manual
      ? t("draws.manual")
      : blocker === "review"
        ? t("draws.blocked.review", { count: readiness.review })
        : blocker === "payment"
          ? t("draws.blocked.payment", { count: readiness.unpaid })
          : blocker
            ? t(`draws.blocked.${blocker}`, { count: readiness.eligible })
            : t("draws.ready", { count: readiness.eligible });
    next = {
      hint,
      action: manual ? undefined : blocker === "review" || blocker === "payment" ? (
        <Button asChild>
          <Link href={`${EVENTS_ROOT}/registrations?sport=${encodeURIComponent(sportName)}`}>
            {t(blocker === "review" ? "draws.reviewEntries" : "draws.seeEntries")}
          </Link>
        </Button>
      ) : (
        <Button disabled={Boolean(blocker)} onClick={() => openDialog("draw")}>{t("draws.generate")}</Button>
      ),
    };
  } else if (!timed) {
    next = { hint: t("draws.next.schedule"), action: <Button onClick={() => openDialog("schedule")}>{t("draws.schedule")}</Button> };
  } else if (!published) {
    next = { hint: t("draws.next.publish"), action: <Button onClick={() => openDialog("publish")}>{t("draws.publish")}</Button> };
  } else {
    next = { hint: t("draws.next.results"), action: <Button variant="outline" onClick={() => openDialog("hide")}>{t("draws.hide")}</Button> };
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="rounded-xl border lg:sticky lg:top-16 lg:flex lg:max-h-[calc(100dvh-5rem)] lg:flex-col">
        <div className="border-b p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" type="search" aria-label={t("catx.search")} placeholder={t("catx.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <nav aria-label={t("draws.categoryAria")} className="max-h-96 overflow-y-auto p-2 lg:max-h-none lg:min-h-0 lg:flex-1">
          {visible.length === 0 && <p className="p-2 text-sm text-muted-foreground">{t("catx.noMatch")}</p>}
          {visible.map(({ sport, list }) => {
            const open = Boolean(needle) || expanded.includes(sport.name);
            const drawn = sport.categories.filter((c) => workspace.brackets.some((b) => b.event === c.event)).length;
            return (
              <div key={sport.name}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpanded((current) => (current.includes(sport.name) ? current.filter((n) => n !== sport.name) : [...current, sport.name]))}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
                  <span className="min-w-0 flex-1 truncate">{content(sport.name)}</span>
                  <span className="text-xs font-normal tabular-nums text-muted-foreground">{t("draws.drawnOf", { drawn, total: sport.categories.length })}</span>
                </button>
                {open && (
                  <ul className="pb-1 pl-4">
                    {list.map((item) => (
                      <li key={item.event}>
                        <button
                          type="button"
                          aria-current={item.event === event ? "true" : undefined}
                          onClick={() => choose(item.event)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            item.event === event && "bg-muted font-medium",
                          )}
                        >
                          <span className="min-w-0 truncate">{content(item.name)}</span>
                          <Tag status={infoFor(item).status} small />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight">{eventLabel(event)}</h2>
              <Tag status={status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {bracket ? t("draws.progress", { played, total: playableCount(matches) }) : t("draws.counts", { ...readiness })}
            </p>
          </div>
        </div>

        <Card className="gap-0 py-0">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="min-w-0 flex-1 basis-64 text-sm">{next.hint}</p>
            <div className="flex items-center gap-2">
              {next.action}
              {bracket && (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={t("draws.more")}><MoreHorizontal className="size-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {timed && <DropdownMenuItem onSelect={() => openDialog("schedule")}>{t("draws.reschedule")}</DropdownMenuItem>}
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => openDialog("clearDraw")}>{t("draws.clear")}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </CardContent>
        </Card>

        {bracket && <BracketView bracket={bracket} names={names} onSelect={setSelected} />}
      </div>

      {selected && bracket && (
        <ResultPanel key={`${event}-${selected.round}-${selected.match}`} event={event} matches={matches} match={selected} refresh={refresh} onClose={() => setSelected(null)} />
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && !busy && setDialog(null)}>
        {dialog && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t(`draws.dialog.${dialog}`)}</DialogTitle>
              <DialogDescription>
                {dialog === "draw" && t("draws.generateDesc", { count: readiness.eligible })}
                {dialog === "schedule" &&
                  t("draws.scheduleDesc", { start: workspace.tournament?.dayStart ?? "07:30", end: workspace.tournament?.dayEnd ?? "18:00" })}
                {dialog === "publish" && t("draws.publishDesc")}
                {dialog === "hide" && t("draws.hideDesc")}
                {dialog === "clearDraw" && t("draws.clearDesc")}
              </DialogDescription>
            </DialogHeader>
            {dialog === "schedule" && (
              <Field label={t("draws.courts")} hint={t("draws.courtsHint")}>
                <Input type="number" min={1} max={16} step={1} value={courts} onChange={(e) => setCourts(e.target.value)} />
              </Field>
            )}
            {(dialog === "schedule" || dialog === "clearDraw") && risky && (
              <p role="alert" className="rounded-md border border-status-warn/40 bg-status-warn/10 p-3 text-sm">
                {published ? `${t("draws.warnPublished")} ` : ""}
                {played > 0 ? t(dialog === "schedule" ? "draws.warnPlayedKept" : "draws.warnPlayedLost", { count: played }) : ""}
              </p>
            )}
            {dialog === "clearDraw" && risky && (
              <Field label={t("draws.clearReason")} required>
                <Input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              </Field>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button variant="outline" disabled={busy} onClick={() => setDialog(null)}>{t("common.cancel")}</Button>
              <Button variant={dialog === "clearDraw" ? "destructive" : "default"} disabled={busy || blocked} onClick={() => void confirm()}>
                {busy ? t("common.saving") : t(`draws.confirmButton.${dialog}`)}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

export function PublicDraws() {
  const info = useSWR("carnival-public", getPublicCarnival, carnivalSWRConfig);
  const [event, setEvent] = useState("");
  const { t, eventLabel } = useEventsT();
  if (info.error) return <ErrorPanel error={info.error} retry={() => info.mutate()} />;
  if (!info.data) return <Busy />;
  // The public endpoint supplies published draws only. Never load organizer data here.
  const draws = info.data.draws ?? [];
  const selected = draws.find((draw) => draw.event === event) ?? draws[0];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{t("public.eyebrow")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{t("public.title")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("public.hint")}</p>
      </div>
      {draws.length ? (
        <>
          <div className="max-w-md">
            <Field label={t("common.category")}>
              <NativeSelect label={t("public.categoryAria")} value={textValue(selected.event)} onChange={setEvent}>
                {draws.map((draw, index) => (
                  <option key={index} value={textValue(draw.event)}>{eventLabel(textValue(draw.event))}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <BracketView bracket={selected} />
        </>
      ) : (
        <Empty title={t("public.none")} description={t("public.noneHint")} />
      )}
    </div>
  );
}
