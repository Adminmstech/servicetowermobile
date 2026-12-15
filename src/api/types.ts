/**
 * Response models.
 *
 * Request bodies are generated from Swagger (src/api/generated/schema.ts, `npm run gen:api`).
 * Swagger does not describe response bodies, so these are written from the API brief and checked
 * against real staging responses (Dec 2026). Fields that are sometimes absent are optional.
 */
import type { components } from './generated/schema';

export type Dto<K extends keyof components['schemas']> = components['schemas'][K];

export type Role = 'poster' | 'tasker';
export type DateMode = 'on' | 'before' | 'flexible';
export type TimeOfDay = 'morning' | 'midday' | 'afternoon' | 'evening';

export type Money = { amountCents: number; currency: string; label: string };

export type Place = {
  label: string;
  suburb?: string;
  state?: string;
  postcode?: string;
  lat: number;
  lng: number;
  [k: string]: unknown; // sent back unchanged
};

export type User = {
  id: string;
  firstName: string;
  lastName?: string;
  displayName?: string;
  initials?: string;
  email?: string | null;
  emailVerified?: boolean;
  phone?: string | null;
  about?: string | null;
  avatar?: { small?: string; large?: string } | string | null;
  roles?: (Role | 'admin')[];
  activeRole: Role;
  homePlace?: Place | null;
};

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  user: User;
  isNewUser: boolean;
};

export type SendCodeResponse = { resendAfterSec?: number; expiresInSec?: number; [k: string]: unknown };

export type Category = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  /** plumbing, electrical, handyman, carpentry, painting, cleaning, gardening, removals, assembly, tiling,
   *  roofing, fencing, air_conditioning, locksmith, pest_control, plastering */
  icon?: string | null;
  parentId?: string | null;
  keywords?: string[];
  suggestedTitles?: string[];
  sortOrder?: number;
  licenceRequired?: boolean;
  licenceLabel?: string | null;
};

export type CategoryRef = Pick<Category, 'id' | 'name' | 'slug' | 'icon'>;

export type CityLocation = {
  id: string;
  name: string;
  slug?: string;
  region: string;
  country?: string;
  center: { lat: number; lng: number };
  radiusKm?: number;
  timezone?: string;
};

export type Features = {
  /** In-app notification list (bell). */
  notifications?: boolean;
  /** Chat per quote. */
  chat?: boolean;
  /** Tradie "Mark job as done" → customer confirms. */
  completionRequests?: boolean;
  emailLogin?: boolean;
  phoneLogin?: boolean;
  googleLogin?: boolean;
  appleLogin?: boolean;
  uploads?: boolean;
  payments?: boolean;
  push?: boolean;
  [k: string]: boolean | undefined;
};

export type AppConfig = {
  brand?: string;
  country?: string;
  currency?: string;
  fees?: { customerBps?: number; taskerBps?: number };
  support?: { email?: string | null; phone?: string | null; hours?: string | null; url?: string | null };
  update?: { required?: boolean; recommended?: boolean; minVersion?: string; latestVersion?: string; storeUrl?: string | null; message?: string };
  maintenance?: { enabled?: boolean; message?: string | null } | null;
  features?: Features;
  limits?: { taskPhotos?: number; portfolioImages?: number; licences?: number; skills?: number; messageLength?: number; taskDescriptionLength?: number };
  categories?: Category[];
  locations?: CityLocation[];
};

export type ProgressStep = { key?: 'posted' | 'quotes' | 'booked' | 'job_day' | string; title: string; at?: string | null; subtitle?: string | null; done: boolean };
export type Progress = { current: number; total: number; steps?: ProgressStep[] };

export type Badge = { label: string; highlight?: boolean };

export type PersonSummary = {
  userId?: string;
  displayName: string;
  firstName?: string;
  initials?: string;
  avatar?: { small?: string; large?: string } | string | null;
  /** Only present for the other party once a job is booked. */
  phone?: string | null;
};

export type Schedule = { dateMode?: DateMode; date?: string | null; timeOfDay?: TimeOfDay | null; label?: string };

export type Slot = { date?: string; time?: string; label?: string; dayLabel?: string; timeLabel?: string };

export type Booking = {
  offerId?: string;
  tasker?: PersonSummary;
  price?: Money;
  gst?: Money;
  slot?: Slot;
  startsAt?: string;
  bookedAt?: string;
  freeCancellationUntil?: string;
};

export type TaskStatus = 'open' | 'assigned' | 'completed' | 'cancelled' | string;

/** A job as it appears in lists (/home activeJob, /tasks/mine, /tasks feed). */
export type TaskSummary = {
  id: string;
  title: string;
  status?: TaskStatus;
  category?: CategoryRef;
  schedule?: Schedule;
  /** Before booking a tradie only gets the suburb label (no street, no coordinates). */
  place?: Partial<Place>;
  budget?: Money;
  badge?: Badge;
  offersCount?: number;
  poster?: PersonSummary;
  booking?: Booking | null;
  progress?: Progress;
  distanceKm?: number | null;
  myOffer?: { id: string; status?: string; total?: Money } | null;
  photo?: ImageSet | null;
  createdAt?: string;
};

export type ViewerRole = 'poster' | 'tasker' | 'booked_tasker' | string;

/** GET /tasks/:id */
export type Task = TaskSummary & {
  description?: string;
  photos?: ImageSet[];
  timezone?: string;
  streetAddress?: string | null;
  viewerRole?: ViewerRole;
  canQuote?: boolean;
  /** Tradie asked the customer to confirm the job is done. Hidden from non-booked tradies. */
  completion?: {
    requestedAt: string | null;
    autoCompleteAt: string | null;
    declinedAt: string | null;
    declineReason: string | null;
    auto?: boolean;
  };
  canRequestCompletion?: boolean;
  canComplete?: boolean;
  canDeclineCompletion?: boolean;
  /** Customer: rate the tradie (job completed, not yet reviewed). */
  canReview?: boolean;
  review?: Review | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  updatedAt?: string;
};

export type TaskerSummary = PersonSummary & {
  headline?: string | null;
  badge?: { type?: string; label: string } | null;
  licensedForThisJob?: boolean;
  abnVerified?: boolean;
  yearsExperience?: number | null;
  ratingAvg?: number | null;
  ratingCount?: number;
  completedTasks?: number;
  completionRate?: number;
};

export type OfferStatus = 'pending' | 'accepted' | 'withdrawn' | 'declined' | 'expired' | string;

export type OfferSummary = {
  id: string;
  status?: OfferStatus;
  isBestMatch?: boolean;
  tasker: TaskerSummary;
  total: Money;
  gstIncluded?: boolean;
  slot?: Slot;
  createdAt?: string;
};

/** GET /offers/:id (also returned by create / update / withdraw). */
export type OfferDetail = OfferSummary & {
  items: { label: string; amount: Money }[];
  gst?: Money;
  gstLabel?: string | null;
  message?: string | null;
  task?: { id: string; title: string; status?: TaskStatus; category?: CategoryRef; schedule?: Schedule; budget?: Money; placeLabel?: string };
  policy?: { freeCancellationHours?: number; note?: string };
  canAccept?: boolean;
  canEdit?: boolean;
  acceptedAt?: string | null;
  updatedAt?: string;
};

/** GET /tasker/offers row. */
export type MyOffer = {
  id: string;
  status?: OfferStatus;
  total: Money;
  slot?: Slot;
  task?: { id: string; title: string; status?: TaskStatus; category?: CategoryRef; schedule?: Schedule; placeLabel?: string; poster?: PersonSummary };
  createdAt?: string;
};

export type TaskOffers = {
  task: { id: string; title: string; status?: TaskStatus; live?: boolean; summary?: string; budget?: Money; offersCount?: number };
  sort?: string;
  offers: OfferSummary[];
};

export type AcceptResponse = {
  booked?: boolean;
  job: Task;
  offerId?: string;
  confirmationSentTo?: string | null;
  calendar?: { title: string; startsAt: string; endsAt: string; location?: string } | null;
};

export type Home = {
  user: { firstName: string; initials?: string; avatar?: unknown; homePlace?: { label: string } | null };
  unreadNotifications?: number;
  unreadMessages?: number;
  categories?: Category[];
  activeJob?: TaskSummary | null;
};

export type TaskerProfile = {
  id?: string;
  userId?: string;
  headline?: string | null;
  bio?: string | null;
  skills?: (string | CategoryRef)[];
  yearsExperience?: number | null;
  serviceArea?: { label: string; lat: number; lng: number; radiusKm: number } | null;
  available?: boolean;
  listed?: boolean;
  completion?: { complete?: boolean; missing?: string[] };
  /** Shape not documented yet: a string or `{ abn, businessName, status }`. */
  abn?: string | { abn?: string; businessName?: string | null; status?: string; verified?: boolean } | null;
  businessName?: string | null;
  gstRegistered?: boolean;
  badges?: { type?: string; label: string }[];
  stats?: { ratingAvg?: number | null; ratingCount?: number; completedTasks?: number; completionRate?: number };
  portfolio?: ImageSet[];
  payoutsEnabled?: boolean;
};

export type UploadTicket = { url: string; fields: Record<string, string>; key: string; maxBytes?: number; expiresInSec?: number };

/** Stored images come back as two sizes of WebP; the URLs never change. */
export type ImageSet = { id?: string; small?: string; large?: string; caption?: string | null };

/** PUT /devices/current */
export type Device = {
  deviceId: string;
  platform: string;
  appVersion?: string;
  pushEnabled: boolean;
  lastSeenAt?: string;
  isCurrent?: boolean;
};

/** GET /taskers row (public tradie card). */
export type TaskerCard = {
  userId: string;
  displayName: string;
  initials?: string;
  avatar?: unknown;
  headline?: string | null;
  skills?: CategoryRef[];
  serviceAreaLabel?: string;
  distanceKm?: number | null;
  badges?: { type?: string; label: string }[];
  yearsExperience?: number | null;
  stats?: { ratingAvg?: number | null; ratingCount?: number; completedTasks?: number; completionRate?: number };
};

/** GET /notifications row. `type` + `data` match the push payload. */
export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { taskId?: string; offerId?: string; conversationId?: string };
  read: boolean;
  createdAt: string;
};

/** One chat thread per quote. */
export type Conversation = {
  id: string;
  offerId: string;
  task: { id: string; title: string; status: TaskStatus | string } | null;
  offerStatus: string | null;
  myRole: Role;
  other: PersonSummary | null;
  canSend: boolean;
  /** Phone numbers / emails allowed (this tradie is booked). */
  contactAllowed: boolean;
  unread: number;
  lastMessage: { text: string; mine: boolean; at: string } | null;
  lastMessageAt: string | null;
};

export type ChatMessage = { id: string; text: string; senderId: string; mine: boolean; createdAt: string };

/** A customer's review of a completed job. */
export type Review = {
  id: string;
  taskId?: string;
  taskTitle: string;
  rating: number;
  comment?: string | null;
  reviewer?: PersonSummary | null;
  createdAt: string;
};

/** GET /taskers/:userId (public tradie profile). */
export type PublicTasker = {
  userId: string;
  displayName: string;
  avatar?: { small?: string; large?: string } | null;
  headline?: string | null;
  bio?: string | null;
  skills?: CategoryRef[];
  yearsExperience?: number | null;
  serviceArea?: { label: string; radiusKm: number } | null;
  available?: boolean;
  portfolio?: ImageSet[];
  badges?: { type?: string; label: string; shortLabel?: string }[];
  stats?: { ratingAvg?: number | null; ratingCount?: number; completedTasks?: number; completionRate?: number | null };
  verified?: { phone?: boolean; email?: boolean; id?: boolean; abn?: boolean };
  gstRegistered?: boolean;
  memberSince?: string;
};

/** Admin: verification queues (GET /admin/verifications/{identity,licences,abn}). */
export type PendingIdentity = { userId: string; name: string | null; email?: string | null; phone?: string | null; documentType: string; submittedAt: string };
export type PendingLicence = {
  licenceId: string;
  userId: string;
  name: string | null;
  type: string;
  issuer?: string;
  region?: string | null;
  categories?: string[];
  expiresAt?: string;
  submittedAt: string;
};
export type PendingAbn = { userId: string; name: string | null; abn: string; businessName?: string | null; gstRegistered?: boolean; abrLookupUrl: string; submittedAt: string };

/** Admin: GET /admin/verifications/taskers/:userId. Document links last 5 minutes. */
export type AdminVerificationFile = {
  user: { id: string; firstName: string | null; lastName: string | null; email: string | null; phone: string | null; status: string; createdAt: string };
  profile: TaskerProfile;
  identity: {
    status: string;
    documentType: string | null;
    submittedAt: string | null;
    rejectionReason: string | null;
    documents: { front: string | null; back: string | null; selfie: string | null };
  };
  licences: {
    id: string;
    type: string;
    issuer?: string;
    region?: string | null;
    number?: string | null;
    expiresAt?: string;
    status: string;
    rejectionReason?: string | null;
    documentUrl: string | null;
  }[];
  abrLookupUrl: string | null;
  documentLinksExpireInSec?: number;
};

export type SupportContact = { phone: string | null; email: string | null; hours: string | null };

/* ---------- Roster (tradie) ---------- */

/** A booked job on the tradie's roster (GET /roster). */
export type RosterJob = {
  id: string;
  title: string;
  status: 'assigned' | 'completed';
  /** "YYYY-MM-DD" / "HH:mm" in the job's time zone. */
  date: string;
  time: string;
  dateLabel: string;
  timeLabel: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  suburb: string | null;
  price: { amountCents: number; currency: string; label: string };
  customer: PersonSummary | null;
  completionRequested: boolean;
  onMyWayAt: string | null;
};

export type Roster = { from: string; to: string; jobs: RosterJob[]; unavailable: string[] };

export type ReminderPrefs = {
  eveningBefore: boolean;
  eveningTime: string;
  hourBefore: boolean;
  fifteenBefore: boolean;
  morningSummary: boolean;
  morningTime: string;
  calendarPrompt: boolean;
  quietHours: boolean;
  quietStart: string;
  quietEnd: string;
};

export type JobReminderKey = 'evening' | 'hour' | 'fifteen';

/** GET /tasks/:id/reminders (booked tradie). */
export type JobReminders = {
  taskId: string;
  reminders: Record<JobReminderKey, boolean>;
  at: Record<JobReminderKey, string>;
  sent: JobReminderKey[];
  calendar: { title: string; startsAt: string; endsAt: string; location: string };
  onMyWayAt: string | null;
  calendarPrompt: boolean;
};

// ------------------------------------------------------------------ plans & invoices

export type PlanId = 'free' | 'pro' | 'business';

export type PlanInfo = {
  id: PlanId;
  name: string;
  priceCents: number;
  /** "$29/month" or "Free". */
  price: string;
  /** null = unlimited. */
  quotesPerMonth: number | null;
  commissionPct: number;
  features: string[];
};

/** GET /billing/subscription (tradies). */
export type MySubscription = {
  plan: PlanInfo;
  source: 'free' | 'stripe' | 'grant';
  status: string;
  renewsAt: string | null;
  endsAt: string | null;
  cancelAtPeriodEnd: boolean;
  paymentIssue: { graceUntil: string | null } | null;
  quotes: { used: number; limit: number | null; resetsOn: string };
  canManageBilling: boolean;
  billingAvailable: boolean;
  plans: PlanInfo[];
};

type MoneyDto = { amountCents: number; currency: string; label: string };

export type InvoiceSummary = {
  id: string;
  number: string;
  kind: 'tax_invoice' | 'invoice';
  status: 'issued' | 'void';
  issuedAt: string;
  taskId: string;
  jobTitle: string;
  jobDate: string;
  seller: { name: string; abn: string | null; gstRegistered: boolean };
  buyer: { name: string };
  total: MoneyDto;
  gst: MoneyDto | null;
  /** Tradie only: TradeMate's commission on the job. */
  commission?: MoneyDto & { pct: number };
  voidReason: string | null;
};
