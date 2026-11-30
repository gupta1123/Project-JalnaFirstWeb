"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  carnivalAction,
  errorMessage,
  requestCarnival,
  uploadCarnivalFile,
} from "@/lib/carnival/api";
import { playerName, textValue } from "@/lib/carnival/model";
import type { Athlete, JsonRecord } from "@/lib/carnival/types";
import { Field, NativeSelect } from "./shared";
import { useEventsT } from "./i18n";

export function AthleteEditor({
  athlete,
  registrationId,
  admin,
  onClose,
  onSaved,
}: {
  athlete: Athlete;
  registrationId: string;
  admin: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const initial: JsonRecord = {
    first: athlete.first,
    last: athlete.last,
    mobile: athlete.mobile,
    dob: athlete.dob.slice(0, 10),
    gender: athlete.gender,
    school: textValue(athlete.school),
    team: textValue(athlete.team),
    captain: athlete.captain === true,
    substitute: athlete.substitute === true,
  };
  const [values, setValues] = useState(initial);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { t, status } = useEventsT();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {t("editor.title", { name: playerName(athlete) })}
          </DialogTitle>
          <DialogDescription>{t("editor.desc")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const changes = Object.fromEntries(
              Object.entries(values).filter(
                ([key, value]) => value !== initial[key],
              ),
            );
            if (!Object.keys(changes).length) {
              setError(t("editor.noChange"));
              return;
            }
            setBusy(true);
            setError("");
            try {
              if (admin)
                await carnivalAction("editRoster", {
                  id: registrationId,
                  athleteId: athlete.athleteId,
                  changes,
                  reason: reason.trim(),
                });
              else
                await requestCarnival(
                  `/athletes/${encodeURIComponent(athlete.athleteId)}`,
                  {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ changes, reason: reason.trim() }),
                  },
                );
              await onSaved();
              toast.success(t("editor.saved"));
              onClose();
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { key: "first", type: "text" },
                { key: "last", type: "text" },
                { key: "mobile", type: "tel" },
                { key: "dob", type: "date" },
                { key: "school", type: "text" },
                { key: "team", type: "text" },
              ].map((field) => (
                <Field key={field.key} label={t(`field.${field.key}`)}>
                  <Input
                    type={field.type}
                    required={["first", "last", "mobile", "dob"].includes(
                      field.key,
                    )}
                    value={String(values[field.key] ?? "")}
                    onChange={(e) =>
                      setValues({ ...values, [field.key]: e.target.value })
                    }
                  />
                </Field>
              ))}
              <Field label={t("field.gender")}>
                <NativeSelect
                  label={t("field.gender")}
                  value={String(values.gender)}
                  onChange={(gender) => setValues({ ...values, gender })}
                >
                  {["male", "female", "other"].map((value) => (
                    <option key={value} value={value}>
                      {status(value)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="flex flex-wrap gap-5">
              {["captain", "substitute"].map((key) => (
                <label
                  className="flex items-center gap-2 text-sm"
                  key={key}
                >
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={values[key] === true}
                    onChange={(e) =>
                      setValues({ ...values, [key]: e.target.checked })
                    }
                  />
                  {t(`field.${key}`)}
                </label>
              ))}
            </div>
            <Field label={t("editor.reason")} required>
              <Textarea
                required
                value={reason}
                maxLength={1000}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              {t("common.cancel")}
            </Button>
            <Button disabled={busy || !reason.trim()}>
              {busy ? t("common.saving") : t("editor.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReplaceAthleteFile({
  athlete,
  registrationId,
  kind,
  admin = false,
  onSaved,
}: {
  athlete: Athlete;
  registrationId: string;
  kind: "age-proof" | "guardian-consent" | "photo";
  admin?: boolean;
  onSaved: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { t } = useEventsT();
  return (
    <form
      className="grid gap-2 rounded-md border p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!file || busy) return;
        setBusy(true);
        setError("");
        try {
          await uploadCarnivalFile(
            `athletes/${encodeURIComponent(athlete.athleteId)}/${kind}`,
            file,
            { registrationId, ...(admin ? { reason } : {}) },
            "PUT",
          );
          setFile(null);
          await onSaved();
          toast.success(t("replace.done"));
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm font-medium">{t(`replace.${kind}`)}</p>
      <Input
        type="file"
        aria-label={t("replace.aria", { name: playerName(athlete) })}
        accept={
          kind === "photo"
            ? "image/jpeg,image/png,image/webp"
            : "application/pdf,image/jpeg,image/png"
        }
        required
        disabled={busy}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      {admin && (
        <Input
          aria-label={t("replace.reason")}
          placeholder={t("replace.reason")}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button size="sm" variant="outline" disabled={busy || !file}>
        {busy ? t("common.uploading") : t("replace.upload")}
      </Button>
    </form>
  );
}
