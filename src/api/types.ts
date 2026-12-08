/**
 * Response models.
 *
 * Request bodies are generated from Swagger (src/api/generated/schema.ts, `npm run gen:api`).
 * The Swagger file does not describe response bodies, so these are written from the API brief;
 * fields the brief doesn't name are optional and screens treat them defensively.
 * Tighten them once the backend publishes response schemas.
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
  roles?: Role[];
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
  icon?: string | null;
  suggestedTitles?: string[];
  licenceRequired?: boolean;
  licenceLabel?: string | null;
};

export type AppConfig = {
  update?: { required?: boolean; recommended?: boolean; storeUrl?: string; latestVersion?: string; message?: string };
  maintenance?: { enabled?: boolean; active?: boolean; message?: string } | null;
  features?: Record<string, boolean>;
  limits?: Record<string, number>;
  categories?: Category[];
  fees?: Record<string, unknown>;
  support?: { email?: string; phone?: string; url?: string };
  [k: string]: unknown;
};

export type ProgressStep = { title: string; subtitle?: string; done: boolean };
export type Progress = { current: number; total: number; steps?: ProgressStep[] };

export type Badge = { label: string; highlight?: boolean };

export type PersonSummary = {
  id?: string;
  displayName: string;
  initials?: string;
  avatar?: { small?: string; large?: string } | string | null;
};

export type TaskSummary = {
  id: string;
  title: string;
  status?: string;
  category?: Category | { id: string; name: string; icon?: string | null };
  categoryId?: string;
  schedule?: { label?: string; dateMode?: DateMode; date?: string | null; timeOfDay?: TimeOfDay | null };
  place?: Partial<Place>;
  suburb?: string;
  distanceKm?: number;
  budget?: Money;
  badge?: Badge;
  progress?: Progress;
  offersCount?: number;
  live?: boolean;
  summary?: string;
  subtitle?: string;
  booking?: {
    offerId?: string;
    freeCancellationUntil?: string;
    slot?: Slot;
    tasker?: PersonSummary;
    total?: Money;
  } | null;
  poster?: PersonSummary;
  myOffer?: { id: string; status?: string; total?: Money } | null;
  createdAt?: string;
  [k: string]: unknown;
};

export type Task = TaskSummary & {
  description?: string;
  photos?: { id: string; url?: string; thumbUrl?: string }[];
  streetAddress?: string | null;
  canCancel?: boolean;
  canComplete?: boolean;
  isMine?: boolean;
};

export type Slot = { date?: string; time?: string; label?: string; dayLabel?: string; timeLabel?: string };

export type TaskerSummary = PersonSummary & {
  ratingAvg?: number | null;
  ratingCount?: number;
  completedTasks?: number;
  yearsExperience?: number | null;
  badge?: Badge | null;
  headline?: string | null;
};

export type OfferSummary = {
  id: string;
  status?: string;
  isBestMatch?: boolean;
  tasker: TaskerSummary;
  total: Money;
  slot?: Slot;
  task?: Pick<TaskSummary, 'id' | 'title'> & Partial<TaskSummary>;
  createdAt?: string;
};

export type OfferDetail = OfferSummary & {
  items: { label: string; amount: Money }[];
  gstLabel?: string | null;
  message?: string | null;
  policy?: { note?: string; freeCancellationUntil?: string };
  canAccept?: boolean;
};

export type TaskOffers = {
  task: TaskSummary;
  offers: OfferSummary[];
};

export type AcceptResponse = {
  job: TaskSummary;
  confirmationSentTo?: string;
  calendar?: { title: string; startsAt: string; endsAt: string; location?: string };
};

export type Home = {
  user: { firstName: string; initials?: string; homePlace?: Place | null };
  unreadNotifications?: number;
  categories?: Category[];
  activeJob?: (TaskSummary & { progress?: Progress }) | null;
};

export type TaskerProfile = {
  headline?: string | null;
  bio?: string | null;
  skills?: (string | Category)[];
  yearsExperience?: number | null;
  serviceArea?: { label: string; lat: number; lng: number; radiusKm: number } | null;
  available?: boolean;
  abn?: { abn?: string; businessName?: string | null; gstRegistered?: boolean; status?: string } | null;
  completion?: { complete?: boolean; percent?: number; missing?: string[] };
  [k: string]: unknown;
};

export type UploadTicket = { url: string; fields: Record<string, string>; key: string };
