"use client";

import { normalizeRegistration, objectList, record } from "./model";
import type {
  AdminWorkspace,
  CarnivalMe,
  CatalogCategory,
  CatalogSport,
  EventSchedule,
  EventStageName,
  JsonRecord,
  PaymentOrder,
  PublicCarnival,
  RegistrationPolicy,
  TournamentSettings,
} from "./types";

export const CARNIVAL_ROOT = "/api/carnival/v1";

export class CarnivalError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "CarnivalError";
  }
}

export async function requestCarnival<T>(
  path = "",
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${CARNIVAL_ROOT}${path}`, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new CarnivalError(
      typeof data?.error === "string"
        ? data.error
        : "The Sports Fest service returned an unexpected response. Please refresh and try again.",
      response.status,
    );
  if (data === null)
    throw new CarnivalError(
      "The Sports Fest service returned an empty response.",
      502,
    );
  return data as T;
}

export function carnivalAction<T = JsonRecord>(
  action: string,
  payload: JsonRecord = {},
): Promise<T> {
  return requestCarnival<T>("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, action }),
  });
}

export const getPublicCarnival = () => requestCarnival<PublicCarnival>();

export async function getCarnivalMe(): Promise<CarnivalMe> {
  const data = await requestCarnival<JsonRecord>("/me");
  return {
    account: record(data.account) as unknown as CarnivalMe["account"],
    registrations: objectList(data.registrations).map(normalizeRegistration),
    admin: data.admin === true,
  };
}

export async function getAdminWorkspace(): Promise<AdminWorkspace> {
  const data = await carnivalAction<JsonRecord>("adminData");
  return {
    registrations: objectList(data.registrations).map(normalizeRegistration),
    brackets: objectList(data.brackets),
    settings: record(data.settings) as Record<string, JsonRecord>,
    categoryRules: objectList(data.categoryRules),
    eventStage: data.eventStage as AdminWorkspace["eventStage"],
    tournament: data.tournament as AdminWorkspace["tournament"],
    catalog: Array.isArray(data.catalog) ? (data.catalog as CatalogSport[]) : undefined,
  };
}

/** Creates or edits a sport. Archiving hides it and blocks new entries; nothing is deleted. */
export const saveSport = (sport: Partial<CatalogSport> & { name: string }, reason = "") =>
  carnivalAction("sportSave", { sport: sport as unknown as JsonRecord, reason });

/** Creates or edits a category. `acknowledgeExisting` confirms a change that could affect existing entries. */
export const saveCategory = (
  sport: string,
  category: Partial<CatalogCategory> & { name: string },
  options: { reason?: string; acknowledgeExisting?: boolean } = {},
) =>
  carnivalAction("categorySave", {
    sport,
    category: category as unknown as JsonRecord,
    reason: options.reason ?? "",
    acknowledgeExisting: options.acknowledgeExisting === true,
  });

export const saveTournamentSettings = (tournament: TournamentSettings, reason = "") =>
  carnivalAction("tournamentSettings", { tournament: tournament as unknown as JsonRecord, reason });

/** Forces a stage, or returns to the dates with "auto". No confirmation or reason needed. */
export const setEventStage = (stage: EventStageName | "auto") =>
  carnivalAction("eventStage", { stage });

export const saveEventSchedule = (schedule: EventSchedule) =>
  carnivalAction("eventSchedule", { schedule: schedule as unknown as JsonRecord });

export const getRegistrationPolicy = () =>
  requestCarnival<RegistrationPolicy>("/registration-policy");

export function uploadCarnivalFile(
  resource: string,
  file: File,
  fields: Record<string, string> = {},
  method = "POST",
) {
  const body = new FormData();
  body.set("file", file);
  Object.entries(fields).forEach(([key, value]) => body.set(key, value));
  return requestCarnival<{ key: string; photoUrl?: string | null }>(
    `/${resource}`,
    { method, body },
  );
}

export function privateFileUrl(
  kind: "photo" | "age_proof" | "guardian_consent",
  key: string,
): string {
  const prefix =
    kind === "photo"
      ? "photos?key="
      : kind === "age_proof"
        ? "age-proofs/"
        : "guardian-consents/";
  return `${CARNIVAL_ROOT}/${prefix}${encodeURIComponent(key)}`;
}

export const carnivalSWRConfig = {
  revalidateOnFocus: false,
  shouldRetryOnError: false,
};

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

type RazorpayResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayInstance = {
  open(): void;
  on(
    event: string,
    callback: (event: { error?: { description?: string } }) => void,
  ): void;
};
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let razorpayLoad: Promise<void> | undefined;
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (razorpayLoad) return razorpayLoad;
  razorpayLoad = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      razorpayLoad = undefined;
      reject(
        new Error(
          "Payment checkout could not load. Your registration is saved; please try payment again.",
        ),
      );
    };
    document.head.appendChild(script);
  });
  return razorpayLoad;
}

export async function payForRegistration(id: string): Promise<void> {
  await loadRazorpay();
  const order = await carnivalAction<PaymentOrder>("createPaymentOrder", {
    id,
  });
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Payment checkout is unavailable.");
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (error?: Error) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve();
    };
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Jalna Sports Fest",
      description: order.description,
      prefill: { name: order.name, email: order.email, contact: order.contact },
      modal: {
        ondismiss: () =>
          settle(
            new Error(
              "Checkout closed. Your registration is saved and payment can be retried.",
            ),
          ),
      },
      handler: async (result: RazorpayResult) => {
        try {
          await carnivalAction("verifyPayment", { id, ...result });
          settle();
        } catch (error) {
          settle(
            new Error(
              `${errorMessage(error)} Refresh your registration status before paying again.`,
            ),
          );
        }
      },
    });
    checkout.on("payment.failed", (event) =>
      settle(
        new Error(
          event.error?.description ??
            "Payment failed. Your registration is saved; check its status before retrying.",
        ),
      ),
    );
    checkout.open();
  });
}
