"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  carnivalAction,
  carnivalSWRConfig,
  errorMessage,
  getPublicCarnival,
} from "@/lib/carnival/api";
import { playerName, textValue } from "@/lib/carnival/model";
import { drawMatches, type DrawMatch } from "@/lib/carnival/draws";
import type { JsonRecord } from "@/lib/carnival/types";
import { useCarnivalAdmin } from "./admin-context";
import {
  Busy,
  ConfirmAction,
  Empty,
  ErrorPanel,
  Field,
  NativeSelect,
  StateBadge,
} from "./shared";
import { useEventsT } from "./i18n";

function ResultEditor({
  event,
  match,
  refresh,
}: {
  event: string;
  match: DrawMatch;
  refresh: () => Promise<void>;
}) {
  const [winner, setWinner] = useState(match.winner);
  const [score, setScore] = useState(match.score);
  const [confirm, setConfirm] = useState(false);
  const { t } = useEventsT();
  const ids = { round: match.round + 1, match: match.match + 1 };
  return (
    <>
      <div className="grid gap-2 border-t pt-3">
        <NativeSelect
          label={t("draws.winnerAria", ids)}
          value={winner}
          onChange={setWinner}
        >
          <option value="">{t("draws.selectWinner")}</option>
          {[match.a, match.b]
            .filter((entry) => entry.id)
            .map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
        </NativeSelect>
        <Input
          aria-label={t("draws.scoreAria", ids)}
          placeholder={t("draws.score")}
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!winner || !!match.winner}
          onClick={() => setConfirm(true)}
        >
          {t("draws.record")}
        </Button>
      </div>
      <ConfirmAction
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("draws.recordTitle")}
        description={t("draws.recordDesc")}
        actionLabel={t("draws.record")}
        onConfirm={async () => {
          await carnivalAction("result", {
            event,
            round: match.round,
            match: match.match,
            winner,
            score,
          });
          await refresh();
          toast.success(t("draws.recorded"));
        }}
      />
    </>
  );
}

function BracketView({
  bracket,
  names,
  admin = false,
  refresh,
}: {
  bracket: JsonRecord;
  names?: Record<string, string>;
  admin?: boolean;
  refresh?: () => Promise<void>;
}) {
  const { t, date, locale } = useEventsT();
  const matches = drawMatches(bracket, names);
  if (!matches.length) return <Empty title={t("draws.unreadable")} />;
  const rounds = [...new Set(matches.map((match) => match.round))];
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {rounds.map((round) => (
        <div key={round} className="min-w-[260px] flex-1 space-y-3">
          <h3 className="text-sm font-semibold">
            {round === rounds.length - 1
              ? t("draws.final")
              : t("draws.round", { count: round + 1 })}
          </h3>
          {matches
            .filter((match) => match.round === round)
            .map((match) => (
              <Card key={match.match}>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    {t("draws.match", { count: match.match + 1 })}
                    {match.court
                      ? ` · ${t("draws.court", { court: match.court })}`
                      : ""}
                    {match.scheduledAt
                      ? ` · ${date(match.scheduledAt)} ${new Date(match.scheduledAt).toLocaleTimeString(locale, { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })} IST`
                      : ""}
                  </p>
                  {[match.a, match.b].map((entry, index) => (
                    <div
                      key={index}
                      className={`rounded-md border px-3 py-2 text-sm ${match.winner && match.winner === entry.id ? "border-primary bg-primary/10 font-semibold" : ""}`}
                    >
                      {entry.id || entry.name !== "To be decided"
                        ? entry.name
                        : t("draws.tbd")}
                      {match.winner && match.winner === entry.id
                        ? ` · ${t("draws.winner")}`
                        : ""}
                    </div>
                  ))}
                  {match.score && (
                    <p className="text-sm font-medium">{match.score}</p>
                  )}
                  {admin && refresh && match.a.id && match.b.id && (
                    <ResultEditor
                      key={`${match.round}-${match.match}-${match.winner}`}
                      event={textValue(bracket.event)}
                      match={match}
                      refresh={refresh}
                    />
                  )}
                </CardContent>
              </Card>
            ))}
        </div>
      ))}
    </div>
  );
}

export function AdminDraws() {
  const { workspace, publicData, refresh } = useCarnivalAdmin();
  const categories = publicData.sports.flatMap((sport) => sport.categories);
  const [event, setEvent] = useState(categories[0]?.event ?? "");
  const [courts, setCourts] = useState(1);
  const [action, setAction] = useState<{
    name: string;
    label: string;
    description: string;
    destructive?: boolean;
    payload?: JsonRecord;
  } | null>(null);
  const [error, setError] = useState("");
  const { t, eventLabel } = useEventsT();
  const bracket = workspace.brackets.find((item) => item.event === event);
  const eligible = workspace.registrations.filter(
    (entry) =>
      entry.event === event &&
      entry.reviewStatus === "approved" &&
      (entry.fee === 0 || entry.paymentStatus === "paid") &&
      !["withdrawn", "rejected", "expired", "cancelled"].includes(
        entry.registrationStatus,
      ),
  );
  const names = Object.fromEntries(
    workspace.registrations.map((entry) => [
      entry.id,
      entry.name || entry.athletes.map(playerName).join(" & ") || entry.id,
    ]),
  );
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-5">
          <div className="grid items-end gap-4 sm:grid-cols-[1fr_150px]">
            <Field label={t("common.category")}>
              <NativeSelect
                label={t("draws.categoryAria")}
                value={event}
                onChange={(value) => {
                  setEvent(value);
                  setError("");
                }}
              >
                {categories.map((category) => (
                  <option key={category.event} value={category.event}>
                    {eventLabel(category.event)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t("draws.courts")}>
              <Input
                type="number"
                min={1}
                max={100}
                step={1}
                value={courts}
                onChange={(e) => setCourts(Number(e.target.value))}
              />
            </Field>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("draws.eligible", { count: eligible.length })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={
                !!bracket || eligible.length < 2 || eligible.length > 128
              }
              onClick={() =>
                setAction({
                  name: "draw",
                  label: t("draws.generate"),
                  description: t("draws.generateDesc"),
                })
              }
            >
              {t("draws.generate")}
            </Button>
            <Button
              variant="outline"
              disabled={!bracket || !Number.isInteger(courts) || courts < 1}
              onClick={() =>
                setAction({
                  name: "schedule",
                  label: t("draws.schedule"),
                  description: t("draws.scheduleDesc", { count: courts }),
                  payload: { courts },
                })
              }
            >
              {t("draws.schedule")}
            </Button>
            <Button
              variant="outline"
              disabled={!bracket}
              onClick={() =>
                setAction({
                  name: "publish",
                  label: bracket?.published
                    ? t("draws.hide")
                    : t("draws.publish"),
                  description: bracket?.published
                    ? t("draws.hideDesc")
                    : t("draws.publishDesc"),
                  payload: { published: !bracket?.published },
                })
              }
            >
              {bracket?.published ? t("draws.hide") : t("draws.publish")}
            </Button>
            <Button
              variant="destructive"
              disabled={!bracket}
              onClick={() =>
                setAction({
                  name: "clearDraw",
                  label: t("draws.clear"),
                  description: t("draws.clearDesc"),
                  destructive: true,
                })
              }
            >
              {t("draws.clear")}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
      {bracket ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              {eventLabel(event)}
            </h2>
            <StateBadge value={bracket.published ? "published" : "draft"} />
          </div>
          <BracketView
            bracket={bracket}
            names={names}
            admin
            refresh={refresh}
          />
        </div>
      ) : (
        <Empty title={t("draws.none")} description={t("draws.noneHint")} />
      )}
      {action && (
        <ConfirmAction
          key={action.name}
          open
          onClose={() => setAction(null)}
          title={t("draws.confirm", { label: action.label })}
          description={action.description}
          actionLabel={action.label}
          destructive={action.destructive}
          onConfirm={async (reason) => {
            try {
              await carnivalAction(action.name, {
                event,
                ...action.payload,
                ...(reason ? { reason } : {}),
              });
              await refresh();
              toast.success(t("draws.updated"));
            } catch (err) {
              setError(errorMessage(err));
              throw err;
            }
          }}
        />
      )}
    </div>
  );
}

export function PublicDraws() {
  const info = useSWR("carnival-public", getPublicCarnival, carnivalSWRConfig);
  const [event, setEvent] = useState("");
  const { t, eventLabel } = useEventsT();
  if (info.error)
    return <ErrorPanel error={info.error} retry={() => info.mutate()} />;
  if (!info.data) return <Busy />;
  // The public endpoint supplies published draws only. Never load organizer data here.
  const draws = info.data.draws ?? [];
  const selected = draws.find((draw) => draw.event === event) ?? draws[0];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{t("public.eyebrow")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {t("public.title")}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("public.hint")}
        </p>
      </div>
      {draws.length ? (
        <>
          <div className="max-w-md">
            <Field label={t("common.category")}>
              <NativeSelect
                label={t("public.categoryAria")}
                value={textValue(selected.event)}
                onChange={setEvent}
              >
                {draws.map((draw, index) => (
                  <option key={index} value={textValue(draw.event)}>
                    {eventLabel(textValue(draw.event))}
                  </option>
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
