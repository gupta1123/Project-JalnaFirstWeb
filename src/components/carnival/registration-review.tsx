"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileCheck2, Pencil, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  carnivalAction,
  privateFileUrl,
  requestCarnival,
} from "@/lib/carnival/api";
import { ageOn, playerName, textValue } from "@/lib/carnival/model";
import type { Athlete, JsonRecord } from "@/lib/carnival/types";
import { AthleteEditor, ReplaceAthleteFile } from "./athlete-editor";
import { useCarnivalAdmin } from "./admin-context";
import { ConfirmAction, Empty, StateBadge } from "./shared";
import { useEventsT } from "./i18n";

type ReviewAction = {
  action: string;
  payload: JsonRecord;
  title: string;
  description: string;
  label: string;
  reason?: boolean;
  destructive?: boolean;
  removeAthlete?: string;
};

export function RegistrationReview({ id }: { id: string }) {
  const { workspace, publicData, refresh } = useCarnivalAdmin();
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [editing, setEditing] = useState<Athlete | null>(null);
  const { t, status, date, money, eventLabel } = useEventsT();
  const entry = workspace.registrations.find((r) => r.id === id);
  if (!entry)
    return (
      <Empty
        title={t("review.notFound")}
        description={t("review.notFoundHint")}
      >
        <Button asChild variant="outline">
          <Link href="/events/registrations">{t("review.all")}</Link>
        </Button>
      </Empty>
    );
  const rule = publicData.sports
    .flatMap((s) => s.categories)
    .find((c) => c.event === entry.event);
  const inactive =
    entry.reviewStatus === "rejected" ||
    ["rejected", "withdrawn", "cancelled"].includes(entry.registrationStatus);
  const hasDraw = workspace.brackets.some((b) => b.event === entry.event);
  const openDocumentAction = (
    athlete: Athlete,
    documentType: string,
    accepted: boolean,
  ) =>
    setAction({
      action: "reviewDocument",
      payload: {
        id,
        athleteId: athlete.athleteId,
        documentType,
        decision: accepted ? "accepted" : "rejected",
      },
      title: t(accepted ? "review.docAcceptTitle" : "review.docRejectTitle", {
        doc: t(
          documentType === "age_proof" ? "col.ageProof" : "col.guardianConsent",
        ),
      }),
      description: t("review.docDesc", { name: playerName(athlete), id }),
      label: accepted ? t("review.docAccept") : t("review.docReject"),
      reason: !accepted,
      destructive: !accepted,
    });
  return (
    <div className="space-y-6">
      <Link
        href="/events/registrations"
        className="text-sm text-muted-foreground underline underline-offset-4"
      >
        {t("review.all")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">
            {entry.name || entry.athletes.map(playerName).join(" & ")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[entry.id, eventLabel(entry.event), entry.createdAt && date(entry.createdAt)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={inactive || entry.reviewStatus === "approved"}
            onClick={() =>
              setAction({
                action: "reviewRegistration",
                payload: { id, decision: "approve" },
                title: t("review.approveTitle"),
                description: t("review.approveDesc"),
                label: t("review.approveLabel"),
              })
            }
          >
            <CheckCircle2 className="size-4" />
            {t("review.approve")}
          </Button>
          <Button
            variant="destructive"
            disabled={inactive}
            onClick={() =>
              setAction({
                action: "reviewRegistration",
                payload: { id, decision: "reject" },
                title: t("review.rejectTitle"),
                description: t("review.rejectDesc"),
                label: t("review.rejectLabel"),
                reason: true,
                destructive: true,
              })
            }
          >
            <XCircle className="size-4" />
            {t("review.reject")}
          </Button>
          <Button
            variant="outline"
            disabled={inactive || hasDraw}
            onClick={() =>
              setAction({
                action: "withdraw",
                payload: { id },
                title: t("review.withdrawTitle"),
                description: t("review.withdrawDesc"),
                label: t("review.withdrawLabel"),
                reason: true,
                destructive: true,
              })
            }
          >
            {t("review.withdraw")}
          </Button>
        </div>
      </div>
      {hasDraw && (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">
          {t("review.drawLock")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: t("review.registration"), value: entry.registrationStatus },
          { label: t("review.review"), value: entry.reviewStatus },
          { label: t("review.payment"), value: entry.paymentStatus },
          { label: t("review.eligibility"), value: entry.eligibilityStatus },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <StateBadge value={item.value} />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-sm text-muted-foreground">
              {t("review.contact")}
            </p>
            <p className="mt-1 font-medium">
              {entry.contactName || t("common.notProvided")}
            </p>
            {entry.contactRelationship && (
              <p className="text-sm">{status(entry.contactRelationship)}</p>
            )}
          </div>
          <div>
            <p className="text-sm text-muted-foreground">
              {t("review.contactDetails")}
            </p>
            <p className="mt-1">
              {entry.contactMobile || t("common.notProvided")}
            </p>
            <p className="text-sm">{entry.contactEmail}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("review.fee")}</p>
            <p className="mt-1 font-medium">{money(entry.fee)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">
              {t("review.paymentRef")}
            </p>
            <p className="mt-1 break-all text-sm">
              {textValue(entry.raw.razorpayPaymentId, entry.raw.paymentId) ||
                t("common.notProvided")}
            </p>
          </div>
        </CardContent>
      </Card>
      <div className="space-y-4">
        {entry.athletes.map((athlete, index) => {
          const age = ageOn(
            athlete.dob.slice(0, 10),
            rule?.ageReferenceDate ?? publicData.event.dates?.start ?? "",
          );
          return (
            <Card key={athlete.athleteId || index}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>
                      {index + 1}. {playerName(athlete)}
                    </CardTitle>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {athlete.athleteId}
                      {athlete.captain === true
                        ? ` · ${t("field.captain")}`
                        : ""}
                      {athlete.substitute === true
                        ? ` · ${t("field.substitute")}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={inactive || !athlete.athleteId}
                      onClick={() => setEditing(athlete)}
                    >
                      <Pencil className="size-4" />
                      {t("review.edit")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        inactive ||
                        !athlete.athleteId ||
                        entry.athletes.length <= (rule?.rosterMin ?? 1)
                      }
                      onClick={() =>
                        setAction({
                          action: "",
                          payload: {},
                          removeAthlete: athlete.athleteId,
                          title: t("review.removeTitle", {
                            name: playerName(athlete),
                          }),
                          description: t("review.removeDesc"),
                          label: t("review.removeLabel"),
                          destructive: true,
                          reason: true,
                        })
                      }
                    >
                      {t("review.remove")}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: t("field.dob"),
                      value: athlete.dob ? date(athlete.dob.slice(0, 10)) : "",
                    },
                    {
                      label: t("field.gender"),
                      value: athlete.gender ? status(athlete.gender) : "",
                    },
                    { label: t("field.mobile"), value: athlete.mobile },
                    {
                      label: t("field.school"),
                      value: textValue(athlete.school, athlete.club),
                    },
                    {
                      label: t("field.guardian"),
                      value: textValue(athlete.guardianName),
                    },
                    {
                      label: t("field.guardianMobile"),
                      value: textValue(athlete.guardianMobile),
                    },
                    {
                      label: t("field.emergency"),
                      value: textValue(athlete.emergencyContact),
                    },
                    {
                      label: t("field.consent"),
                      value:
                        athlete.guardianConsent === true
                          ? t("review.consentRecorded")
                          : age !== null && age >= 18
                            ? t("review.consentAdult")
                            : t("review.consentCheck"),
                    },
                  ].map((field) => (
                    <div key={field.label}>
                      <dt className="text-muted-foreground">{field.label}</dt>
                      <dd className="mt-1">
                        {field.value || t("common.notProvided")}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="space-y-3 rounded-lg border p-4">
                    <p className="font-medium">{t("review.photo")}</p>
                    {athlete.photo ? (
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={privateFileUrl("photo", athlete.photo)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t("review.viewPhoto")}
                        </a>
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t("review.noPhoto")}
                      </p>
                    )}
                    {!inactive && athlete.athleteId && (
                      <ReplaceAthleteFile
                        athlete={athlete}
                        registrationId={id}
                        kind="photo"
                        admin
                        onSaved={refresh}
                      />
                    )}
                  </div>
                  {(
                    [
                      {
                        type: "age_proof" as const,
                        label: t("col.ageProof"),
                        key: athlete.ageProofKey,
                        review: athlete.ageProofReview,
                      },
                      {
                        type: "guardian_consent" as const,
                        label: t("col.guardianConsent"),
                        key: athlete.guardianConsentKey,
                        review: athlete.guardianConsentReview,
                      },
                    ]
                  ).map((document) => (
                    <div
                      key={document.type}
                      className="space-y-3 rounded-lg border p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-2 font-medium">
                          <FileCheck2 className="size-4" />
                          {document.label}
                        </p>
                        <StateBadge
                          value={
                            document.review?.status ||
                            (document.key ? "pending" : "not_provided")
                          }
                        />
                      </div>
                      {document.key ? (
                        <Button variant="outline" size="sm" asChild>
                          <a
                            href={privateFileUrl(document.type, document.key)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {t("review.viewDoc")}
                          </a>
                        </Button>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {t("review.noDoc")}
                        </p>
                      )}
                      {document.review?.reason && (
                        <p className="text-sm text-destructive">
                          {document.review.reason}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            inactive || !document.key || !athlete.athleteId
                          }
                          onClick={() =>
                            openDocumentAction(athlete, document.type, true)
                          }
                        >
                          {t("review.accept")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            inactive || !document.key || !athlete.athleteId
                          }
                          onClick={() =>
                            openDocumentAction(athlete, document.type, false)
                          }
                        >
                          {t("review.reject")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {action && (
        <ConfirmAction
          key={`${action.action}-${JSON.stringify(action.payload)}`}
          open
          title={action.title}
          description={action.description}
          actionLabel={action.label}
          reasonRequired={action.reason}
          destructive={action.destructive}
          onClose={() => setAction(null)}
          onConfirm={async (reason) => {
            if (action.removeAthlete)
              await requestCarnival(
                `/athletes/${encodeURIComponent(action.removeAthlete)}`,
                {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ reason }),
                },
              );
            else
              await carnivalAction(action.action, {
                ...action.payload,
                ...(reason ? { reason } : {}),
              });
            await refresh();
            toast.success(t("common.changeSaved"));
          }}
        />
      )}
      {editing && (
        <AthleteEditor
          key={editing.athleteId}
          athlete={editing}
          registrationId={id}
          admin
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
