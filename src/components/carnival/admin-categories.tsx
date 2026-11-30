"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { carnivalAction, errorMessage } from "@/lib/carnival/api";
import { record } from "@/lib/carnival/model";
import type { CategoryRule } from "@/lib/carnival/types";
import { useCarnivalAdmin } from "./admin-context";
import { Field, NativeSelect, StateBadge } from "./shared";
import { useEventsT } from "./i18n";

function CategoryEditor({ category }: { category: CategoryRule }) {
  const { workspace, refresh } = useCarnivalAdmin();
  const { t, status, eventLabel } = useEventsT();
  const settings = workspace.settings[category.event] ?? {};
  const rawRules =
    workspace.categoryRules.find((rule) => rule.event === category.event) ?? {};
  const rules = { ...category, ...record(rawRules.rules), ...rawRules };
  const [fee, setFee] = useState(Number(settings.fee ?? category.fee));
  const [capacity, setCapacity] = useState(
    typeof settings.capacity === "number"
      ? String(settings.capacity)
      : typeof category.capacity === "number"
        ? String(category.capacity)
        : "",
  );
  const [closed, setClosed] = useState(settings.closed === true);
  const [rosterMin, setRosterMin] = useState(Number(rules.rosterMin));
  const [rosterMax, setRosterMax] = useState(Number(rules.rosterMax));
  const [maxAge, setMaxAge] = useState(
    typeof rules.maxAge === "number" ? String(rules.maxAge) : "",
  );
  const [genderRule, setGenderRule] = useState(
    String(rules.genderRule ?? "any"),
  );
  const [referenceDate, setReferenceDate] = useState(
    String(rules.ageReferenceDate ?? ""),
  );
  const [rulesText, setRulesText] = useState(String(rules.rulesText ?? ""));
  const [approved, setApproved] = useState(
    rawRules.approved === true ||
      (rawRules.approved === undefined && category.rulesApproved),
  );
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [limits, setLimits] = useState({
    captainMin: rules.captainMin === undefined ? "" : String(rules.captainMin),
    captainMax: rules.captainMax === undefined ? "" : String(rules.captainMax),
    substituteMax:
      rules.substituteMax === undefined ? "" : String(rules.substituteMax),
  });
  async function save(kind: "settings" | "categoryRules") {
    if (!reason.trim() || busy) return;
    if (
      kind === "settings" &&
      (!Number.isFinite(fee) ||
        fee < 0 ||
        (capacity !== "" &&
          (!Number.isSafeInteger(Number(capacity)) || Number(capacity) < 1)))
    ) {
      setError(t("cats.errFee"));
      return;
    }
    if (
      !Number.isSafeInteger(rosterMin) ||
      !Number.isSafeInteger(rosterMax) ||
      rosterMin < 1 ||
      rosterMax < rosterMin
    ) {
      setError(t("cats.errRoster"));
      return;
    }
    setBusy(kind);
    setError("");
    try {
      if (kind === "settings")
        await carnivalAction("settings", {
          key: category.event,
          reason: reason.trim(),
          value: {
            fee,
            closed,
            ...(capacity.trim() ? { capacity: Number(capacity) } : {}),
          },
        });
      else
        await carnivalAction("categoryRules", {
          event: category.event,
          reason: reason.trim(),
          rules: {
            rosterMin,
            rosterMax,
            maxAge: maxAge === "" ? null : Number(maxAge),
            genderRule,
            ageReferenceDate: referenceDate,
            rulesText,
            approved,
            ...Object.fromEntries(
              Object.entries(limits)
                .filter(([, value]) => value !== "")
                .map(([key, value]) => [key, Number(value)]),
            ),
          },
        });
      await refresh();
      setReason("");
      toast.success(
        kind === "settings" ? t("cats.savedSettings") : t("cats.savedRules"),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy("");
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{eventLabel(category.event)}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("cats.format", {
            type: status(category.entryType),
            unit: category.feeUnit
              ? status(category.feeUnit)
              : t("cats.entryUnit"),
          })}
        </p>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <fieldset disabled={!!busy} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t("cats.fee")}>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={fee}
                  onChange={(event) => setFee(Number(event.target.value))}
                />
              </Field>
              <Field label={t("cats.capacity")}>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  placeholder={t("common.notSet")}
                  value={capacity}
                  onChange={(event) => setCapacity(event.target.value)}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-primary"
                  checked={closed}
                  onChange={(event) => setClosed(event.target.checked)}
                />
                {t("cats.close")}
              </label>
            </div>
            <div className="border-t pt-6">
              <h3 className="mb-4 font-medium">{t("cats.rules")}</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label={t("cats.minAthletes")}>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={rosterMin}
                    onChange={(e) => setRosterMin(Number(e.target.value))}
                  />
                </Field>
                <Field label={t("cats.maxAthletes")}>
                  <Input
                    type="number"
                    min={rosterMin}
                    step={1}
                    value={rosterMax}
                    onChange={(e) => setRosterMax(Number(e.target.value))}
                  />
                </Field>
                <Field label={t("cats.maxAge")} hint={t("cats.maxAgeHint")}>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value)}
                  />
                </Field>
                <Field label={t("cats.refDate")}>
                  <Input
                    type="date"
                    value={referenceDate}
                    onChange={(e) => setReferenceDate(e.target.value)}
                  />
                </Field>
                <Field label={t("cats.gender")}>
                  <NativeSelect
                    label={t("cats.gender")}
                    value={genderRule}
                    onChange={setGenderRule}
                  >
                    {["any", "male", "female", "mixed"].map((value) => (
                      <option key={value} value={value}>
                        {status(value)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                {Object.keys(limits).map((key) => (
                  <Field
                    label={t(`cats.${key}`)}
                    key={key}
                  >
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      placeholder={t("cats.unchanged")}
                      value={limits[key as keyof typeof limits]}
                      onChange={(e) =>
                        setLimits({ ...limits, [key]: e.target.value })
                      }
                    />
                  </Field>
                ))}
              </div>
              <div className="mt-4">
                <Field label={t("cats.rulesText")}>
                  <Textarea
                    value={rulesText}
                    onChange={(e) => setRulesText(e.target.value)}
                  />
                </Field>
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-primary"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                />
                {t("cats.approved")}
              </label>
            </div>
            <Field label={t("cats.reason")} required>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
                placeholder={t("cats.reasonPlaceholder")}
                required
              />
            </Field>
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              disabled={
                !!busy ||
                !reason.trim() ||
                fee < 0 ||
                (capacity !== "" && Number(capacity) < 1)
              }
              onClick={() => save("settings")}
            >
              {busy === "settings" ? t("common.saving") : t("cats.saveSettings")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!!busy || !reason.trim()}
              onClick={() => save("categoryRules")}
            >
              {busy === "categoryRules" ? t("common.saving") : t("cats.saveRules")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function AdminCategories() {
  const { publicData, workspace } = useCarnivalAdmin();
  const categories = publicData.sports.flatMap((sport) => sport.categories);
  const [event, setEvent] = useState(categories[0]?.event ?? "");
  const selected = categories.find((category) => category.event === event);
  const registration = publicData.event.registration;
  const { t, date, eventLabel } = useEventsT();
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-2">
          <h2 className="font-semibold">{t("cats.window")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("cats.range", {
              from: date(registration?.opensAt),
              to: date(registration?.closesAt),
            })}{" "}
            <StateBadge value={registration?.status ?? "unknown"} />
          </p>
          <p className="text-sm text-muted-foreground">
            {t("cats.windowHint")}
          </p>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <div className="space-y-4">
          <Field label={t("common.category")}>
            <NativeSelect
              label={t("cats.select")}
              value={event}
              onChange={setEvent}
            >
              {categories.map((category) => (
                <option key={category.event} value={category.event}>
                  {eventLabel(category.event)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <p className="text-sm text-muted-foreground">
            {t("cats.count", { count: categories.length })}
          </p>
        </div>
        {selected && (
          <CategoryEditor
            key={`${selected.event}-${JSON.stringify(workspace.settings[selected.event])}-${JSON.stringify(workspace.categoryRules.find((rule) => rule.event === selected.event))}`}
            category={selected}
          />
        )}
      </div>
    </div>
  );
}
