import type {
  Athlete,
  CarnivalRegistration,
  CategoryRule,
  DocumentReview,
  JsonRecord,
  PlayerDraft,
  RegistrationDraft,
} from "./types.ts";

export function record(value: unknown): JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : {};
}

export function textValue(...values: unknown[]): string {
  return (
    values.find(
      (value): value is string => typeof value === "string" && value.length > 0,
    ) ?? ""
  );
}

export function objectList(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? value.map(record) : [];
}

function documentReview(
  value: unknown,
  fallbackStatus?: unknown,
): DocumentReview {
  const item = record(value);
  return {
    ...item,
    key: textValue(item.key),
    status: textValue(item.status, item.reviewStatus, fallbackStatus),
    reason: textValue(item.reason),
  };
}

export function normalizeAthlete(value: unknown): Athlete {
  const source = record(value);
  const item = { ...record(source.details), ...source };
  const reviews = record(item.documentReviews);
  const proof = record(item.ageProof);
  const consent = record(item.guardianConsentDocument);
  return {
    ...item,
    athleteId: textValue(item.athleteId, item.id, item._id),
    first: textValue(item.first, item.firstName, item.name),
    last: textValue(item.last, item.lastName),
    mobile: textValue(item.mobile, item.phoneNumber),
    dob: textValue(item.dob, item.dateOfBirth),
    gender: textValue(item.gender),
    photo: textValue(item.photo, item.photoKey, item.photoUrl),
    ageProofKey: textValue(item.ageProofKey, proof.key),
    guardianConsentKey: textValue(item.guardianConsentKey, consent.key),
    ageProofReview: documentReview(
      item.ageProofReview ?? reviews.age_proof ?? proof,
      item.ageProofStatus,
    ),
    guardianConsentReview: documentReview(
      item.guardianConsentReview ?? reviews.guardian_consent ?? consent,
      item.guardianConsentStatus,
    ),
  };
}

export function normalizeRegistration(value: unknown): CarnivalRegistration {
  const item = record(value);
  const contact = record(
    item.designatedContact ?? item.contact ?? item.account,
  );
  return {
    id: textValue(item.id, item.registrationId, item._id),
    event: textValue(item.event),
    name: textValue(item.name, item.teamName),
    contactName: textValue(contact.name, contact.fullName, item.contactName),
    contactMobile: textValue(
      contact.mobile,
      contact.phoneNumber,
      item.contactMobile,
    ),
    contactEmail: textValue(contact.email, item.contactEmail),
    contactRelationship: textValue(item.contactRelationship),
    reviewStatus: textValue(item.reviewStatus) || "pending_review",
    paymentStatus: textValue(item.paymentStatus) || "unknown",
    registrationStatus:
      textValue(item.registrationStatus, item.status) || "submitted",
    eligibilityStatus: textValue(item.eligibilityStatus) || "not_reviewed",
    fee:
      typeof item.fee === "number" && Number.isFinite(item.fee)
        ? item.fee
        : Number.NaN,
    createdAt: textValue(item.createdAt, item.submittedAt),
    athletes: objectList(item.athletes ?? item.players).map(normalizeAthlete),
    raw: item,
  };
}

export function playerName(player: { first?: string; last?: string }): string {
  return (
    [player.first, player.last].filter(Boolean).join(" ") || "Unnamed athlete"
  );
}

export function statusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function money(
  amount: number,
  currency = "INR",
  locale = "en-IN",
): string {
  if (!Number.isFinite(amount)) return "Not provided";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    // Whole amounts read as ₹500; paise are shown only when there are any.
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function dateLabel(value?: string, locale = "en-IN"): string {
  if (!value) return "Not set";
  const date = new Date(
    value.length === 10 ? `${value}T00:00:00+05:30` : value,
  );
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(date);
}

export function ageOn(dob: string, referenceDate: string): number | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dob) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
  )
    return null;
  const birth = new Date(`${dob}T00:00:00Z`);
  const reference = new Date(`${referenceDate}T00:00:00Z`);
  if (
    Number.isNaN(birth.getTime()) ||
    Number.isNaN(reference.getTime()) ||
    birth.toISOString().slice(0, 10) !== dob ||
    reference.toISOString().slice(0, 10) !== referenceDate ||
    dob > referenceDate
  )
    return null;
  let age = reference.getUTCFullYear() - birth.getUTCFullYear();
  if (
    reference.getUTCMonth() < birth.getUTCMonth() ||
    (reference.getUTCMonth() === birth.getUTCMonth() &&
      reference.getUTCDate() < birth.getUTCDate())
  )
    age--;
  return age;
}

export function blankPlayer(): PlayerDraft {
  return {
    clientId:
      globalThis.crypto?.randomUUID?.() ??
      `player-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    first: "",
    last: "",
    mobile: "",
    dob: "",
    gender: "",
    school: "",
    team: "",
    captain: false,
    substitute: false,
    photo: "",
    ageProofKey: "",
    guardianConsentKey: "",
    guardianName: "",
    guardianRelationship: "",
    guardianMobile: "",
    guardianConsent: false,
    emergencyContact: "",
  };
}

export function categoryAvailable(category: CategoryRule): boolean {
  return (
    category.enabled === true &&
    category.rulesApproved === true &&
    category.registrationOpen === true
  );
}

export function validateDraft(
  draft: RegistrationDraft,
  category: CategoryRule,
): string[] {
  const errors: string[] = [];
  const phone = (value: string) => /^\+?[\d ()-]{10,16}$/.test(value.trim());
  if (draft.event !== category.event || !categoryAvailable(category))
    errors.push("This category is not open for registration.");
  if (!draft.contactRelationship)
    errors.push("Select your relationship to the athletes.");
  if (category.entryType !== "individual" && !draft.name.trim())
    errors.push("Enter a team or pair name.");
  if (
    draft.players.length < category.rosterMin ||
    draft.players.length > category.rosterMax
  )
    errors.push(
      `This category requires ${category.rosterMin}–${category.rosterMax} athletes.`,
    );
  const keys = new Set<string>();
  draft.players.forEach((player, index) => {
    const prefix = `Athlete ${index + 1}: `;
    if (!player.first.trim() || !player.last.trim())
      errors.push(prefix + "enter first and last names.");
    if (!phone(player.mobile))
      errors.push(prefix + "enter a valid mobile number.");
    const age = ageOn(player.dob, category.ageReferenceDate ?? "");
    if (age === null)
      errors.push(
        prefix +
          "enter a valid DOB. The category must have an age reference date.",
      );
    if (
      age !== null &&
      typeof category.maxAge === "number" &&
      age >= category.maxAge
    )
      errors.push(
        prefix +
          `must be under ${category.maxAge} on ${dateLabel(category.ageReferenceDate)}.`,
      );
    if (!player.gender) errors.push(prefix + "select gender.");
    if (
      ["male", "female"].includes(category.genderRule ?? "") &&
      player.gender !== category.genderRule
    )
      errors.push(prefix + "gender does not match this category.");
    if (!player.photo) errors.push(prefix + "upload a photo.");
    if (category.ageProofRequired !== false && !player.ageProofKey)
      errors.push(prefix + "upload age proof.");
    if (category.schoolRequired && !player.school.trim())
      errors.push(prefix + "enter school or club.");
    if (category.teamRequired && !player.team.trim())
      errors.push(prefix + "enter team affiliation.");
    if (age !== null && age < 18) {
      if (
        !player.guardianName.trim() ||
        !player.guardianRelationship.trim() ||
        !phone(player.guardianMobile) ||
        !phone(player.emergencyContact)
      )
        errors.push(
          prefix + "complete guardian and emergency contact details.",
        );
      if (!player.guardianConsent || !player.guardianConsentKey)
        errors.push(prefix + "guardian consent and its document are required.");
    }
    const key = `${player.first.trim().toLowerCase()}|${player.last.trim().toLowerCase()}|${player.dob}`;
    if (keys.has(key))
      errors.push(prefix + "this athlete is already in this roster.");
    keys.add(key);
  });
  if (
    category.genderRule === "mixed" &&
    !["male", "female"].every((gender) =>
      draft.players.some((player) => player.gender === gender),
    )
  )
    errors.push("Mixed doubles requires one male and one female athlete.");
  const captains = draft.players.filter((player) => player.captain).length;
  const substitutes = draft.players.filter(
    (player) => player.substitute,
  ).length;
  if (category.captainMin !== undefined && captains < category.captainMin)
    errors.push(`Select at least ${category.captainMin} captain(s).`);
  if (category.captainMax !== undefined && captains > category.captainMax)
    errors.push(`Select no more than ${category.captainMax} captain(s).`);
  if (
    category.substituteMax !== undefined &&
    substitutes > category.substituteMax
  )
    errors.push(`Select no more than ${category.substituteMax} substitutes.`);
  if (!draft.consent || !draft.consentVersion)
    errors.push("Read and accept the current registration policy.");
  return errors;
}

export function csvValue(value: unknown): string {
  let safe = value == null ? "" : String(value);
  // Prevent spreadsheet formula execution when an export is opened in Excel/Sheets.
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(safe)) safe = `'${safe}`;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function makeCsv(rows: unknown[][]): string {
  return "\uFEFF" + rows.map((row) => row.map(csvValue).join(",")).join("\r\n");
}
