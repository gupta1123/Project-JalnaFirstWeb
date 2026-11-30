export type JsonRecord = Record<string, unknown>;

export interface CategoryRule {
  event: string;
  name: string;
  enabled: boolean;
  rulesApproved: boolean;
  registrationOpen: boolean;
  fee: number;
  feeCurrency?: string;
  feeUnit?: string;
  entryType: string;
  rosterMin: number;
  rosterMax: number;
  genderRule?: string;
  ageReferenceDate?: string;
  maxAge?: number | null;
  rulesText?: string;
  rulesStatus?: string;
  capacity?: number;
  remaining?: number;
  captainMin?: number;
  captainMax?: number;
  substituteMax?: number;
  schoolRequired?: boolean;
  teamRequired?: boolean;
  ageProofRequired?: boolean;
}

export interface CarnivalSport {
  name: string;
  icon?: string;
  description?: string;
  entryType?: string;
  categories: CategoryRule[];
}

export interface PublicCarnival {
  event: {
    id: string;
    title: string;
    publicName?: string;
    overview?: string;
    organizer?: string;
    dates?: { start?: string; end?: string; timezone?: string };
    venue?: { name?: string; city?: string; state?: string };
    registration?: {
      opensAt?: string;
      closesAt?: string;
      channel?: string;
      status?: string;
    };
    generalRules?: string[];
    scheduleOutline?: Array<{ date: string; title: string; summary?: string }>;
    assets?: { logo?: string; heroImage?: string };
  };
  sports: CarnivalSport[];
  settings?: Record<string, JsonRecord>;
  draws: JsonRecord[];
  admin: boolean;
}

export interface CarnivalAccount {
  id: string;
  name: string;
  email?: string;
  mobile?: string;
}

export interface DocumentReview {
  key?: string;
  status?: string;
  reason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface Athlete extends JsonRecord {
  athleteId: string;
  first: string;
  last: string;
  mobile: string;
  dob: string;
  gender: string;
  photo?: string;
  ageProofKey?: string;
  guardianConsentKey?: string;
  ageProofReview?: DocumentReview;
  guardianConsentReview?: DocumentReview;
}

export interface CarnivalRegistration {
  id: string;
  event: string;
  name: string;
  contactName: string;
  contactMobile: string;
  contactEmail: string;
  contactRelationship: string;
  reviewStatus: string;
  paymentStatus: string;
  registrationStatus: string;
  eligibilityStatus: string;
  fee: number;
  createdAt: string;
  athletes: Athlete[];
  raw: JsonRecord;
}

export interface CarnivalMe {
  account: CarnivalAccount;
  registrations: CarnivalRegistration[];
  admin: boolean;
}

export interface AdminWorkspace {
  registrations: CarnivalRegistration[];
  brackets: JsonRecord[];
  settings: Record<string, JsonRecord>;
  categoryRules: JsonRecord[];
}

export interface RegistrationPolicy {
  consentPolicyVersion: string;
  policyDocument: {
    url: string;
    fileName: string;
    contentType: string;
    size: number;
  } | null;
}

export interface PlayerDraft {
  clientId: string;
  first: string;
  last: string;
  mobile: string;
  dob: string;
  gender: string;
  school: string;
  team: string;
  captain: boolean;
  substitute: boolean;
  photo: string;
  ageProofKey: string;
  guardianConsentKey: string;
  guardianName: string;
  guardianRelationship: string;
  guardianMobile: string;
  guardianConsent: boolean;
  emergencyContact: string;
}

export interface RegistrationDraft {
  event: string;
  name: string;
  contactRelationship: string;
  players: PlayerDraft[];
  consent: boolean;
  consentVersion: string;
}

export interface RazorpayResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface PaymentOrder {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  registrationId: string;
  name?: string;
  email?: string;
  contact?: string;
  description?: string;
}
