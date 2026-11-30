"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  CheckCheck,
  Download,
  FileClock,
  Hourglass,
  Inbox,
  ListFilter,
  Search,
  Sparkles,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { makeCsv, playerName } from "@/lib/carnival/model";
import type { CarnivalRegistration, CategoryRule } from "@/lib/carnival/types";
import { cn } from "@/lib/utils";
import { EVENTS_ROOT, useCarnivalAdmin } from "./admin-context";
import {
  feeCleared,
  pendingDocuments,
  relativeTime,
  sportIcon,
  sportTone,
  stageMeta,
  stageOf,
  STAGES,
  useNow,
  type Stage,
} from "./event-insights";
import { downloadCsv, Empty, NativeSelect } from "./shared";
import { useEventsT } from "./i18n";

const PAGE_SIZE = 20;
const STALE_REVIEW_DAYS = 3;

const entryTitle = (r: CarnivalRegistration) =>
  r.name || r.athletes.map(playerName).join(" & ") || r.id;
const entryHref = (id: string) =>
  `${EVENTS_ROOT}/registrations/${encodeURIComponent(id)}`;

export function AdminRegistrations() {
  const { workspace, publicData } = useCarnivalAdmin();
  const router = useRouter();
  const now = useNow(60_000);
  const { t, status, money, date, locale, number, content, eventLabel } =
    useEventsT();
  const ago = (value: string) =>
    relativeTime(value, now, locale, t("time.justNow"));
  const hasDate = (value: string) => !Number.isNaN(Date.parse(value));
  const listRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Stage | "">("");
  const [search, setSearch] = useState("");
  const [sport, setSport] = useState("");
  const [category, setCategory] = useState("");
  const [review, setReview] = useState("");
  const [payment, setPayment] = useState("");
  const [entryStatus, setEntryStatus] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [page, setPage] = useState(1);

  const registrations = workspace.registrations;
  const sports = publicData.sports;
  const categories = sports.flatMap((item) => item.categories);

  /* ---------------- Derived numbers ---------------- */
  const stats = useMemo(() => {
    const byStage: Record<Stage, CarnivalRegistration[]> = {
      review: [],
      payment: [],
      ready: [],
      closed: [],
    };
    registrations.forEach((r) => byStage[stageOf(r)].push(r));
    const active = registrations.length - byStage.closed.length;
    const sum = (list: CarnivalRegistration[]) =>
      list.reduce((total, r) => total + (Number.isFinite(r.fee) ? r.fee : 0), 0);
    const docsWaiting = registrations.reduce(
      (total, r) => (stageOf(r) === "closed" ? total : total + pendingDocuments(r)),
      0,
    );
    const athletes = registrations
      .filter((r) => stageOf(r) !== "closed")
      .reduce((total, r) => total + r.athletes.length, 0);
    return {
      byStage,
      active,
      athletes,
      docsWaiting,
      collected: sum(registrations.filter((r) => r.paymentStatus === "paid")),
      outstanding: sum(
        registrations.filter(
          (r) => stageOf(r) !== "closed" && !feeCleared(r),
        ),
      ),
    };
  }, [registrations]);

  /* ---------------- Filtering ---------------- */
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return registrations
      .filter(
        (entry) =>
          (!view || stageOf(entry) === view) &&
          (!query ||
            [
              entry.id,
              entry.name,
              entry.contactName,
              entry.contactMobile,
              entry.contactEmail,
              ...entry.athletes.map(playerName),
            ]
              .join(" ")
              .toLowerCase()
              .includes(query)) &&
          (!sport || entry.event.split("|")[0] === sport) &&
          (!category || entry.event === category) &&
          (!review || entry.reviewStatus === review) &&
          (!payment || entry.paymentStatus === payment) &&
          (!entryStatus || entry.registrationStatus === entryStatus) &&
          (!eligibility || entry.eligibilityStatus === eligibility),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    registrations,
    view,
    search,
    sport,
    category,
    review,
    payment,
    entryStatus,
    eligibility,
  ]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const withReset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };
  const advanced = [
    {
      key: "review",
      label: t("filter.review"),
      value: review,
      setter: setReview,
      values: registrations.map((r) => r.reviewStatus),
    },
    {
      key: "payment",
      label: t("filter.payment"),
      value: payment,
      setter: setPayment,
      values: registrations.map((r) => r.paymentStatus),
    },
    {
      key: "entry",
      label: t("filter.entry"),
      value: entryStatus,
      setter: setEntryStatus,
      values: registrations.map((r) => r.registrationStatus),
    },
    {
      key: "eligibility",
      label: t("filter.eligibility"),
      value: eligibility,
      setter: setEligibility,
      values: registrations.map((r) => r.eligibilityStatus),
    },
  ];
  const activeChips: Array<{ label: string; clear: () => void }> = [
    ...(view
      ? [{ label: t(`stage.${view}`), clear: () => withReset(setView)("") }]
      : []),
    ...(sport
      ? [
          {
            label: content(sport),
            clear: () => {
              setSport("");
              setCategory("");
              setPage(1);
            },
          },
        ]
      : []),
    ...(category
      ? [
          {
            label: content(category.split("|")[1] ?? category),
            clear: () => withReset(setCategory)(""),
          },
        ]
      : []),
    ...advanced
      .filter((f) => f.value)
      .map((f) => ({
        label: `${f.label}: ${status(f.value)}`,
        clear: () => withReset(f.setter)(""),
      })),
    ...(search.trim()
      ? [{ label: `“${search.trim()}”`, clear: () => withReset(setSearch)("") }]
      : []),
  ];
  const clearAll = () => {
    setView("");
    setSearch("");
    setSport("");
    setCategory("");
    advanced.forEach((f) => f.setter(""));
    setPage(1);
  };
  const focusCategory = (event: string) => {
    setView("");
    setSport(event.split("|")[0]);
    setCategory(event);
    setPage(1);
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const focusStage = (stage: Stage | "") => {
    setView(stage);
    setPage(1);
  };

  /* ---------------- Exports (respect current filters) ---------------- */
  function exportEntries(finance: boolean) {
    const rows: unknown[][] = finance
      ? [
          [
            "Registration ID",
            "Category",
            "Entry name",
            "Fee INR",
            "Payment status",
            "Review status",
            "Entry status",
            "Payment reference",
          ],
          ...filtered.map((r) => [
            r.id,
            r.event,
            r.name,
            r.fee,
            r.paymentStatus,
            r.reviewStatus,
            r.registrationStatus,
            r.raw.razorpayPaymentId ?? r.raw.paymentId ?? "",
          ]),
        ]
      : [
          [
            "Registration ID",
            "Sport",
            "Category",
            "Entry name",
            "Athlete",
            "Captain",
            "Substitute",
          ],
          ...filtered
            .filter((r) => stageOf(r) === "ready")
            .flatMap((r) =>
              r.athletes.map((p) => [
                r.id,
                ...r.event.split("|"),
                r.name,
                playerName(p),
                p.captain === true ? "Yes" : "No",
                p.substitute === true ? "Yes" : "No",
              ]),
            ),
        ];
    downloadCsv(
      makeCsv(rows),
      finance ? "events-finance.csv" : "events-draw-roster.csv",
    );
  }

  /* ---------------- Attention queue ---------------- */
  const oldestPending = [...stats.byStage.review].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )[0];
  const staleCount = stats.byStage.review.filter((r) => {
    const t = Date.parse(r.createdAt);
    return !Number.isNaN(t) && now - t > STALE_REVIEW_DAYS * 86_400_000;
  }).length;
  const capacityOf = (c: CategoryRule) => {
    const value = workspace.settings[c.event]?.capacity ?? c.capacity;
    return typeof value === "number" && value > 0 ? value : null;
  };
  const activeIn = (event: string) =>
    registrations.filter((r) => r.event === event && stageOf(r) !== "closed")
      .length;
  const nearlyFull = categories.filter((c) => {
    const cap = capacityOf(c);
    return cap !== null && activeIn(c.event) / cap >= 0.8;
  });
  const rulesPending = categories.filter(
    (c) => c.enabled && !c.rulesApproved,
  );

  const attention: Array<{
    icon: LucideIcon;
    tone: string;
    title: string;
    detail?: string;
    action: ReactNode;
  }> = [];
  if (stats.docsWaiting)
    attention.push({
      icon: FileClock,
      tone: "text-status-warn bg-status-warn/10",
      title: t("attention.docs", { count: stats.docsWaiting }),
      action: (
        <AttentionButton onClick={() => focusStage("review")}>
          {t("action.review")}
        </AttentionButton>
      ),
    });
  if (oldestPending)
    attention.push({
      icon: Hourglass,
      tone: staleCount
        ? "text-destructive bg-destructive/10"
        : "text-status-info bg-status-info/10",
      title: staleCount
        ? t("attention.stale", { count: staleCount, days: STALE_REVIEW_DAYS })
        : t("attention.oldest"),
      detail: [
        entryTitle(oldestPending),
        hasDate(oldestPending.createdAt) ? ago(oldestPending.createdAt) : "",
      ]
        .filter(Boolean)
        .join(" · "),
      action: (
        <AttentionButton href={entryHref(oldestPending.id)}>
          {t("action.open")}
        </AttentionButton>
      ),
    });
  if (stats.byStage.payment.length)
    attention.push({
      icon: Wallet,
      tone: "text-status-info bg-status-info/10",
      title: t("attention.unpaid", { count: stats.byStage.payment.length }),
      detail: t("stat.due", { amount: money(stats.outstanding) }),
      action: (
        <AttentionButton onClick={() => focusStage("payment")}>
          {t("action.view")}
        </AttentionButton>
      ),
    });
  if (nearlyFull.length)
    attention.push({
      icon: Users,
      tone: "text-status-warn bg-status-warn/10",
      title: t("attention.nearFull", { count: nearlyFull.length }),
      detail: nearlyFull
        .slice(0, 3)
        .map((c) => eventLabel(c.event))
        .join(", "),
      action: (
        <AttentionButton href={`${EVENTS_ROOT}/categories`}>
          {t("action.adjust")}
        </AttentionButton>
      ),
    });
  if (rulesPending.length)
    attention.push({
      icon: Sparkles,
      tone: "text-muted-foreground bg-muted",
      title: t("attention.rules", { count: rulesPending.length }),
      action: (
        <AttentionButton href={`${EVENTS_ROOT}/categories`}>
          {t("action.approve")}
        </AttentionButton>
      ),
    });

  const readyShare = stats.active
    ? Math.round((stats.byStage.ready.length / stats.active) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* ---------- Headline numbers ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          icon={Inbox}
          label={t("stat.active")}
          value={number(stats.active)}
          detail={t("common.athletes", { count: stats.athletes })}
        />
        <StatTile
          icon={FileClock}
          label={t("stat.review")}
          value={number(stats.byStage.review.length)}
          detail={t("stat.docs", { count: stats.docsWaiting })}
          accent="text-status-warn"
        />
        <StatTile
          icon={Wallet}
          label={t("stat.collected")}
          value={money(stats.collected)}
          detail={t("stat.due", { amount: money(stats.outstanding) })}
        />
        <StatTile
          icon={CheckCheck}
          label={t("stat.ready")}
          value={number(stats.byStage.ready.length)}
          accent="text-status-ok"
          progress={readyShare}
        />
      </div>

      {/* ---------- Pipeline + attention ---------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="gap-0 py-0">
          <CardContent className="space-y-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold">{t("pipeline.title")}</h2>
              {view && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => focusStage("")}
                >
                  {t("pipeline.showAll")}
                </Button>
              )}
            </div>
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={STAGES.map(
                (s) => `${t(`stage.${s.key}`)}: ${stats.byStage[s.key].length}`,
              ).join(", ")}
            >
              {registrations.length > 0 &&
                STAGES.map((s) => {
                  const count = stats.byStage[s.key].length;
                  if (!count) return null;
                  return (
                    <div
                      key={s.key}
                      className={cn(
                        "h-full border-r-2 border-card transition-[width,opacity] duration-500 last:border-r-0",
                        s.tone,
                        view && view !== s.key && "opacity-30",
                      )}
                      style={{
                        width: `${(count / registrations.length) * 100}%`,
                      }}
                    />
                  );
                })}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STAGES.map((s) => {
                const count = stats.byStage[s.key].length;
                const selected = view === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => focusStage(selected ? "" : s.key)}
                    className={cn(
                      "group rounded-xl border p-3 text-left outline-none transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      selected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "hover:border-foreground/20 hover:bg-muted/50",
                    )}
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <span className={cn("size-2 rounded-full", s.dot)} />
                      {t(`stage.${s.key}`)}
                    </span>
                    <span className="mt-1 block text-2xl font-semibold tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardContent className="p-5">
            <h2 className="font-semibold">{t("attention.title")}</h2>
            {attention.length ? (
              <ul className="mt-3 divide-y">
                {attention.map((item) => (
                  <li
                    key={item.title}
                    className="flex items-center gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-lg",
                        item.tone,
                      )}
                    >
                      <item.icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      {item.detail && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.detail}
                        </p>
                      )}
                    </div>
                    {item.action}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-6 grid justify-items-center gap-2 pb-4 text-center">
                <span className="grid size-10 place-items-center rounded-full bg-status-ok/10 text-status-ok">
                  <CheckCheck className="size-5" />
                </span>
                <p className="text-sm font-medium">{t("attention.clear")}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ---------- Registrations ---------- */}
      <Card className="scroll-mt-16 gap-0 py-0" ref={listRef}>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {t("list.title")}{" "}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">
                {filtered.length === registrations.length
                  ? registrations.length
                  : `${filtered.length} / ${registrations.length}`}
              </span>
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                title={t("list.exportHint")}
                onClick={() => exportEntries(false)}
              >
                <Download className="size-4" />
                {t("list.drawRoster")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                title={t("list.exportHint")}
                onClick={() => exportEntries(true)}
              >
                <Download className="size-4" />
                {t("list.finance")}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label={t("list.searchAria")}
                className="pl-9"
                placeholder={t("list.search")}
                value={search}
                onChange={(e) => withReset(setSearch)(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 lg:flex">
              <div className="lg:w-44">
                <NativeSelect
                  label={t("list.filterBy", { label: t("filter.sport") })}
                  value={sport}
                  onChange={(value) => {
                    setSport(value);
                    setCategory("");
                    setPage(1);
                  }}
                >
                  <option value="">{t("common.allSports")}</option>
                  {sports.map((s) => (
                    <option key={s.name} value={s.name}>
                      {content(s.name)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="lg:w-48">
                <NativeSelect
                  label={t("list.filterBy", { label: t("filter.category") })}
                  value={category}
                  onChange={withReset(setCategory)}
                >
                  <option value="">{t("list.allCategories")}</option>
                  {categories
                    .filter((c) => !sport || c.event.split("|")[0] === sport)
                    .map((c) => (
                      <option key={c.event} value={c.event}>
                        {sport ? content(c.name) : eventLabel(c.event)}
                      </option>
                    ))}
                </NativeSelect>
              </div>
            </div>
            <Button
              variant={showMore ? "secondary" : "outline"}
              aria-expanded={showMore}
              onClick={() => setShowMore((value) => !value)}
            >
              <ListFilter className="size-4" />
              {t("list.statuses")}
              {advanced.some((f) => f.value) && (
                <span className="rounded-full bg-primary px-1.5 text-[11px] leading-5 text-primary-foreground">
                  {advanced.filter((f) => f.value).length}
                </span>
              )}
            </Button>
          </div>

          {showMore && (
            <div className="grid gap-2 rounded-xl border border-dashed bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4">
              {advanced.map((filter) => (
                <NativeSelect
                  key={filter.key}
                  label={t("list.filterBy", { label: filter.label })}
                  value={filter.value}
                  onChange={withReset(filter.setter)}
                >
                  <option value="">{t("list.any", { label: filter.label })}</option>
                  {[...new Set(filter.values)].sort().map((value) => (
                    <option key={value} value={value}>
                      {status(value)}
                    </option>
                  ))}
                </NativeSelect>
              ))}
            </div>
          )}

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1.5 text-xs font-medium hover:bg-muted"
                  aria-label={t("list.removeFilter", { label: chip.label })}
                >
                  {chip.label}
                  <X className="size-3 text-muted-foreground" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("list.clearAll")}
              </button>
            </div>
          )}

          {!filtered.length ? (
            <Empty
              title={registrations.length ? t("list.noMatches") : t("list.none")}
            >
              {activeChips.length > 0 && (
                <Button variant="outline" size="sm" onClick={clearAll}>
                  {t("list.clearFilters")}
                </Button>
              )}
            </Empty>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-xl border md:block">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>{t("col.entry")}</TableHead>
                      <TableHead>{t("col.category")}</TableHead>
                      <TableHead>{t("col.contact")}</TableHead>
                      <TableHead>{t("col.stage")}</TableHead>
                      <TableHead className="text-right">{t("col.fee")}</TableHead>
                      <TableHead className="text-right">{t("col.submitted")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((r) => (
                      <TableRow
                        key={r.id}
                        className="group cursor-pointer"
                        onClick={(event) => {
                          if ((event.target as HTMLElement).closest("a")) return;
                          router.push(entryHref(r.id));
                        }}
                      >
                        <TableCell className="max-w-72">
                          <div className="flex items-center gap-3">
                            <SportBadge event={r.event} />
                            <div className="min-w-0">
                              <Link
                                className="block truncate font-medium underline-offset-4 group-hover:underline"
                                href={entryHref(r.id)}
                              >
                                {entryTitle(r)}
                              </Link>
                              <p className="truncate text-xs text-muted-foreground">
                                {r.id} ·{" "}
                                {t("common.athletes", { count: r.athletes.length })}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm">
                            {content(r.event.split("|")[1] ?? r.event)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {content(r.event.split("|")[0])}
                          </p>
                        </TableCell>
                        <TableCell className="max-w-48">
                          <p className="truncate">
                            {r.contactName || t("common.notProvided")}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {r.contactMobile}
                          </p>
                        </TableCell>
                        <TableCell>
                          <StageCell entry={r} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <p>{money(r.fee)}</p>
                          <p className="text-xs text-muted-foreground">
                            {status(r.paymentStatus)}
                          </p>
                        </TableCell>
                        <TableCell
                          className="whitespace-nowrap text-right text-sm text-muted-foreground"
                          title={date(r.createdAt)}
                        >
                          {ago(r.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <ul className="grid gap-2 md:hidden">
                {pageRows.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={entryHref(r.id)}
                      className="flex items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/50"
                    >
                      <SportBadge event={r.event} />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate font-medium">{entryTitle(r)}</p>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {ago(r.createdAt)}
                          </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {eventLabel(r.event)} ·{" "}
                          {t("common.athletes", { count: r.athletes.length })} ·{" "}
                          {money(r.fee)}
                        </p>
                        <StageCell entry={r} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      {t("common.previous")}
                    </Button>
                    <span className="tabular-nums text-muted-foreground">
                      {currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      {t("common.next")}
                    </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ---------- Sport board ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("sports.title")}</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href={`${EVENTS_ROOT}/categories`}>
              {t("sports.manage")}
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sports.map((s) => {
            const Icon = sportIcon(s.icon);
            const tone = sportTone(sports, s.name);
            const sportEntries = registrations.filter(
              (r) => r.event.split("|")[0] === s.name && stageOf(r) !== "closed",
            ).length;
            return (
              <Card key={s.name} className="gap-0 overflow-hidden py-0">
                <div
                  className="h-1"
                  style={{ background: tone }}
                  aria-hidden="true"
                />
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="grid size-9 place-items-center rounded-lg"
                      style={{
                        background: `color-mix(in oklch, ${tone} 15%, transparent)`,
                        color: tone,
                      }}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {content(s.name)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("sports.active", { count: sportEntries })}
                      </p>
                    </div>
                  </div>
                  <ul className="space-y-1">
                    {s.categories.map((c) => (
                      <CategoryRow
                        key={c.event}
                        category={c}
                        entries={registrations.filter((r) => r.event === c.event)}
                        capacity={capacityOf(c)}
                        fee={Number(workspace.settings[c.event]?.fee ?? c.fee)}
                        closed={workspace.settings[c.event]?.closed === true}
                        selected={category === c.event}
                        onSelect={() => focusCategory(c.event)}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function StatTile({
  icon: Icon,
  label,
  value,
  detail,
  accent,
  progress,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
  accent?: string;
  progress?: number;
}) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex h-full flex-col gap-1 p-4">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium">{label}</span>
          <Icon className={cn("size-4", accent)} />
        </div>
        <p className="truncate text-2xl font-semibold tabular-nums sm:text-3xl">
          {value}
        </p>
        {detail && (
          <p className="truncate text-xs text-muted-foreground">{detail}</p>
        )}
        {progress !== undefined && (
          <div className="mt-auto pt-2">
            <div className="h-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-status-ok transition-[width] duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AttentionButton({
  children,
  href,
  onClick,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  return href ? (
    <Button size="sm" variant="ghost" className="shrink-0" asChild>
      <Link href={href}>
        {children}
        <ArrowRight className="size-3.5" />
      </Link>
    </Button>
  ) : (
    <Button size="sm" variant="ghost" className="shrink-0" onClick={onClick}>
      {children}
      <ArrowRight className="size-3.5" />
    </Button>
  );
}

function SportBadge({ event }: { event: string }) {
  const { publicData } = useCarnivalAdmin();
  const { content } = useEventsT();
  const name = event.split("|")[0];
  const sport = publicData.sports.find((s) => s.name === name);
  const tone = sportTone(publicData.sports, name);
  const Icon = sportIcon(sport?.icon);
  return (
    <span
      className="grid size-9 shrink-0 place-items-center rounded-lg"
      style={{
        background: `color-mix(in oklch, ${tone} 15%, transparent)`,
        color: tone,
      }}
      title={content(name)}
    >
      <Icon className="size-4" />
    </span>
  );
}

function StageCell({ entry }: { entry: CarnivalRegistration }) {
  const { t, status } = useEventsT();
  const stage = stageMeta(stageOf(entry));
  const docs = pendingDocuments(entry);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
          stage.text,
        )}
      >
        <span className={cn("size-1.5 rounded-full", stage.dot)} />
        {t(`stage.${stage.key}`)}
      </span>
      {stage.key === "review" && docs > 0 && (
        <span className="text-xs text-muted-foreground">
          {t("stat.docs", { count: docs })}
        </span>
      )}
      {stage.key === "closed" && (
        <span className="text-xs text-muted-foreground">
          {status(
            entry.reviewStatus === "rejected"
              ? "rejected"
              : entry.registrationStatus,
          )}
        </span>
      )}
    </div>
  );
}

function CategoryRow({
  category,
  entries,
  capacity,
  fee,
  closed,
  selected,
  onSelect,
}: {
  category: CategoryRule;
  entries: CarnivalRegistration[];
  capacity: number | null;
  fee: number;
  closed: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t, money, status: statusText, content } = useEventsT();
  const active = entries.filter((r) => stageOf(r) !== "closed");
  const fill = capacity ? Math.min(100, (active.length / capacity) * 100) : 0;
  const status = !category.enabled
    ? { label: t("cat.disabled"), className: "text-muted-foreground" }
    : !category.rulesApproved
      ? { label: t("cat.rulesPending"), className: "text-status-warn" }
      : closed || !category.registrationOpen
        ? { label: t("cat.closed"), className: "text-muted-foreground" }
        : { label: t("cat.open"), className: "text-status-ok" };
  const barTone =
    fill >= 100 ? "bg-destructive" : fill >= 80 ? "bg-status-warn" : "bg-primary";
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "w-full rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
          selected ? "bg-primary/5 ring-1 ring-primary/40" : "hover:bg-muted/60",
        )}
      >
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate">{content(category.name)}</span>
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {active.length}
            {capacity ? ` / ${capacity}` : ""}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
          {capacity ? (
            <div
              className={cn("h-full rounded-full transition-[width] duration-700", barTone)}
              style={{ width: `${fill}%` }}
            />
          ) : (
            <div className="h-full w-full bg-[repeating-linear-gradient(90deg,var(--border)_0_4px,transparent_4px_8px)]" />
          )}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
          <span className={cn("font-medium", status.className)}>
            {status.label}
          </span>
          <span className="text-muted-foreground">
            {money(fee)}
            {category.feeUnit ? `/${statusText(category.feeUnit)}` : ""}
          </span>
        </div>
      </button>
    </li>
  );
}
