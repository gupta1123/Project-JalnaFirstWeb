"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { CreditCard, Loader2, Pencil, Printer, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  carnivalSWRConfig,
  errorMessage,
  getCarnivalMe,
  payForRegistration,
  privateFileUrl,
} from "@/lib/carnival/api";
import { dateLabel, money, playerName, textValue } from "@/lib/carnival/model";
import type { Athlete, CarnivalRegistration } from "@/lib/carnival/types";
import { AthleteEditor, ReplaceAthleteFile } from "./athlete-editor";
import { Busy, Empty, ErrorPanel, StateBadge } from "./shared";

function EntryDetail({
  entry,
  refresh,
}: {
  entry: CarnivalRegistration;
  refresh: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Athlete | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const inactive =
    entry.reviewStatus === "rejected" ||
    ["rejected", "withdrawn", "cancelled", "expired"].includes(
      entry.registrationStatus,
    );
  const needsPayment =
    entry.fee > 0 && entry.paymentStatus !== "paid" && !inactive;
  const editable = !inactive && entry.reviewStatus !== "rejected";
  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold">
                {entry.name ||
                  entry.athletes.map(playerName).join(" & ") ||
                  "Your registration"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {entry.event.replace("|", " · ")}
              </p>
              <p className="mt-2 font-mono text-sm">{entry.id}</p>
            </div>
            <Button
              variant="outline"
              className="no-print"
              onClick={() => window.print()}
            >
              <Printer className="size-4" />
              Print summary
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Entry status", value: entry.registrationStatus },
              { label: "Organizer review", value: entry.reviewStatus },
              { label: "Payment", value: entry.paymentStatus },
            ].map((item) => (
              <div
                key={item.label}
                className="space-y-2 rounded-lg bg-muted/40 p-4"
              >
                <p className="text-sm text-muted-foreground">{item.label}</p>
                <StateBadge value={item.value} />
              </div>
            ))}
          </div>
          <div className="rounded-lg border p-4">
            <p className="font-medium">What happens next?</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {inactive
                ? "This entry is no longer active. Contact the organizers if you need help. A refund is not automatically issued."
                : entry.reviewStatus !== "approved"
                  ? "An organizer will review your entry and the documents for each athlete. Replace any rejected documents below. Payment and organizer approval are separate."
                  : needsPayment
                    ? "Your entry is approved. Complete payment to become eligible for the draw."
                    : "Your entry is approved and no payment is outstanding. Check published fixtures for your reporting time."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Entry fee</p>
              <p className="text-xl font-semibold">
                {entry.fee === 0 ? "Free entry" : money(entry.fee)}
              </p>
              {textValue(entry.raw.razorpayPaymentId, entry.raw.paymentId) && (
                <p className="mt-1 break-all text-xs text-muted-foreground">
                  Payment reference:{" "}
                  {textValue(entry.raw.razorpayPaymentId, entry.raw.paymentId)}
                </p>
              )}
            </div>
            {needsPayment && (
              <Button
                className="no-print"
                disabled={paying}
                onClick={async () => {
                  if (paying) return;
                  setPaying(true);
                  setError("");
                  try {
                    await payForRegistration(entry.id);
                    toast.success(
                      "Payment verified. Registration status refreshed.",
                    );
                  } catch (err) {
                    setError(errorMessage(err));
                  } finally {
                    try {
                      await refresh();
                    } catch {
                      setError(
                        "Payment status could not be refreshed. Refresh this entry before paying again.",
                      );
                    } finally {
                      setPaying(false);
                    }
                  }
                }}
              >
                {paying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CreditCard className="size-4" />
                )}
                {paying ? "Checking payment…" : `Pay ${money(entry.fee)}`}
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
      {entry.athletes.map((athlete, index) => (
        <Card key={athlete.athleteId || index}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-lg">
                {index + 1}. {playerName(athlete)}
              </CardTitle>
              {editable && athlete.athleteId && (
                <Button
                  variant="outline"
                  className="no-print"
                  size="sm"
                  onClick={() => setEditing(athlete)}
                >
                  <Pencil className="size-4" />
                  Correct details
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {dateLabel(athlete.dob.slice(0, 10))} · {athlete.gender} ·{" "}
              {athlete.mobile}
              {athlete.captain === true ? " · Captain" : ""}
              {athlete.substitute === true ? " · Substitute" : ""}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  {
                    kind: "age_proof",
                    label: "Age proof",
                    key: athlete.ageProofKey,
                    review: athlete.ageProofReview,
                  },
                  {
                    kind: "guardian_consent",
                    label: "Guardian consent",
                    key: athlete.guardianConsentKey,
                    review: athlete.guardianConsentReview,
                  },
                ] as const
              )
                .filter((document) => document.key || document.review?.status)
                .map((document) => (
                  <div
                    className="space-y-3 rounded-lg border p-4"
                    key={document.kind}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{document.label}</p>
                      <StateBadge
                        value={document.review?.status || "pending"}
                      />
                    </div>
                    {document.review?.reason && (
                      <p className="text-sm text-destructive">
                        {document.review.reason}
                      </p>
                    )}
                    {document.key && (
                      <a
                        className="text-sm underline underline-offset-4 no-print"
                        href={privateFileUrl(document.kind, document.key)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View uploaded document
                      </a>
                    )}
                    {editable &&
                      document.review?.status === "rejected" &&
                      athlete.athleteId && (
                        <div className="no-print">
                          <ReplaceAthleteFile
                            athlete={athlete}
                            registrationId={entry.id}
                            kind={
                              document.kind === "age_proof"
                                ? "age-proof"
                                : "guardian-consent"
                            }
                            onSaved={refresh}
                          />
                        </div>
                      )}
                  </div>
                ))}
            </div>
            {editable && athlete.athleteId && (
              <details className="no-print">
                <summary className="cursor-pointer text-sm text-muted-foreground">
                  Replace player photo
                </summary>
                <div className="mt-3">
                  <ReplaceAthleteFile
                    athlete={athlete}
                    registrationId={entry.id}
                    kind="photo"
                    onSaved={refresh}
                  />
                </div>
              </details>
            )}
          </CardContent>
        </Card>
      ))}
      {editing && (
        <AthleteEditor
          key={editing.athleteId}
          athlete={editing}
          registrationId={entry.id}
          admin={false}
          onSaved={refresh}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

export function MyRegistrations({ id }: { id?: string }) {
  const router = useRouter();
  const me = useSWR("carnival-me", getCarnivalMe, carnivalSWRConfig);
  if (me.error)
    return (
      <ErrorPanel
        error={me.error}
        loginPath={
          id
            ? `/sports-fest/my-registrations/${id}`
            : "/sports-fest/my-registrations"
        }
        retry={() => me.mutate()}
      />
    );
  if (!me.data) return <Busy />;
  const refresh = async () => {
    await me.mutate();
  };
  const entry = id
    ? me.data.registrations.find((registration) => registration.id === id)
    : undefined;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        {id ? (
          <Link
            className="text-sm underline underline-offset-4"
            href="/sports-fest/my-registrations"
          >
            All my registrations
          </Link>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight">
            My registrations
          </h1>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={refresh}>
            <RefreshCw className="size-4" />
            Refresh status
          </Button>
          <Button
            onClick={() => {
              try {
                sessionStorage.removeItem(
                  `jalna-sports-draft:${me.data?.account.id}`,
                );
              } catch {
                /* New entry still works without storage. */
              }
              router.push("/sports-fest/register");
            }}
          >
            Start a new entry
          </Button>
        </div>
      </div>
      {id ? (
        entry ? (
          <EntryDetail entry={entry} refresh={refresh} />
        ) : (
          <Empty
            title="Registration not found"
            description="Only entries belonging to your signed-in My Jalna account are shown. Refresh if you just submitted."
          />
        )
      ) : !me.data.registrations.length ? (
        <Empty
          title="No registrations yet"
          description="Your individual, doubles, and team entries will appear here after submission."
        >
          <Button asChild>
            <Link href="/sports-fest/register">Register for a sport</Link>
          </Button>
        </Empty>
      ) : (
        <div className="grid gap-4">
          {me.data.registrations.map((registration) => (
            <Card key={registration.id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <h2 className="font-semibold">
                    <Link
                      className="underline-offset-4 hover:underline"
                      href={`/sports-fest/my-registrations/${encodeURIComponent(registration.id)}`}
                    >
                      {registration.name ||
                        registration.athletes.map(playerName).join(" & ") ||
                        registration.id}
                    </Link>
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {registration.event.replace("|", " · ")} ·{" "}
                    {registration.athletes.length} athlete(s)
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {registration.id}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <StateBadge value={registration.reviewStatus} />
                    <StateBadge value={registration.paymentStatus} />
                    <StateBadge value={registration.registrationStatus} />
                  </div>
                </div>
                <Button variant="outline" asChild>
                  <Link
                    href={`/sports-fest/my-registrations/${encodeURIComponent(registration.id)}`}
                  >
                    View entry
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
