"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { carnivalAction, errorMessage } from "@/lib/carnival/api";
import type { DrawMatch } from "@/lib/carnival/draws";
import { cn } from "@/lib/utils";
import { useMatchLabels } from "./draw-bracket";
import { laterResultsRemoved } from "./draw-state";
import { useEventsT } from "./i18n";
import { Field } from "./shared";

/** Enter, correct or remove one match result. Says what else a correction will remove before it happens. */
export function ResultPanel({
  event,
  matches,
  match,
  onClose,
  refresh,
}: {
  event: string;
  matches: DrawMatch[];
  match: DrawMatch;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const { t } = useEventsT();
  const labels = useMatchLabels();
  const [winner, setWinner] = useState(match.winner);
  const [score, setScore] = useState(match.score);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const recorded = Boolean(match.winner);
  const changingWinner = recorded && winner !== match.winner;
  const removed = changingWinner ? laterResultsRemoved(matches, match.round, match.match, winner) : 0;
  const unchanged = winner === match.winner && score === match.score;
  const total = new Set(matches.map((m) => m.round)).size;

  async function send(nextWinner: string) {
    setBusy(true);
    setError("");
    const wiped = recorded && nextWinner !== match.winner ? laterResultsRemoved(matches, match.round, match.match, nextWinner) : 0;
    try {
      await carnivalAction("result", {
        event,
        round: match.round,
        match: match.match,
        winner: nextWinner,
        score: nextWinner ? score : "",
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(wiped ? { acknowledge: true } : {}),
      });
      await refresh();
      toast.success(nextWinner ? t("draws.recorded") : t("draws.resultRemoved"));
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{recorded ? t("draws.editResult") : t("draws.enterResult")}</SheetTitle>
          <SheetDescription>
            {labels.round(match.round, total)} · {labels.when(match)}
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (winner && !unchanged && (!changingWinner || reason.trim())) void send(winner);
          }}
        >
          <div className="space-y-2">
            <p id="winner" className="text-sm font-medium">{t("draws.selectWinner")}</p>
            <div role="radiogroup" aria-labelledby="winner" className="grid gap-2">
              {[match.a, match.b].map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="radio"
                  aria-checked={winner === entry.id}
                  disabled={busy}
                  onClick={() => setWinner(entry.id)}
                  className={cn(
                    "rounded-lg border px-4 py-3 text-left text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    winner === entry.id ? "border-primary bg-primary/10 font-semibold" : "hover:bg-muted/60",
                  )}
                >
                  {entry.name}
                </button>
              ))}
            </div>
          </div>
          <Field label={t("draws.score")}>
            <Input value={score} maxLength={100} disabled={busy} placeholder="21-15, 21-18" onChange={(e) => setScore(e.target.value)} />
          </Field>
          {removed > 0 && (
            <p role="alert" className="rounded-md border border-status-warn/40 bg-status-warn/10 p-3 text-sm">
              {t("draws.willRemove", { count: removed })}
            </p>
          )}
          {recorded && (
            <Field label={t("draws.changeReason")} required={changingWinner}>
              <Input value={reason} maxLength={500} disabled={busy} onChange={(e) => setReason(e.target.value)} />
            </Field>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || !winner || unchanged || (changingWinner && !reason.trim())}>
              {busy ? t("common.saving") : t("draws.record")}
            </Button>
            {recorded && (
              <Button type="button" variant="ghost" disabled={busy || !reason.trim()} onClick={() => void send("")}>
                {t("draws.removeResult")}
              </Button>
            )}
          </div>
          {recorded && !reason.trim() && <p className="text-xs text-muted-foreground">{t("draws.changeNeedsReason")}</p>}
        </form>
      </SheetContent>
    </Sheet>
  );
}
