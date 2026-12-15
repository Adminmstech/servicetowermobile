/** One function per backend call used by the app. Paths and bodies follow the Swagger docs. */
import { Platform } from 'react-native';
import { api, ApiError } from './client';
import { APP_VERSION, LOCALE, PLATFORM } from './config';
import { secureStore } from './secureStore';
import { uuid } from '../utils/uuid';
import type {
  AcceptResponse,
  AppConfig,
  AppNotification,
  ChatMessage,
  Conversation,
  AuthResponse,
  Category,
  Device,
  Dto,
  Home,
  OfferDetail,
  MyOffer,
  AdminVerificationFile,
  PendingAbn,
  PendingIdentity,
  PendingLicence,
  Place,
  PublicTasker,
  SupportContact,
  Review,
  Role,
  SendCodeResponse,
  Task,
  TaskerProfile,
  TaskOffers,
  TaskSummary,
  UploadTicket,
  User,
  JobReminders,
  JobReminderKey,
  ReminderPrefs,
  Roster,
  MySubscription,
  PlanId,
  InvoiceSummary,
} from './types';

export async function deviceInfo() {
  return {
    deviceId: await secureStore.getDeviceId(),
    platform: PLATFORM,
    appVersion: APP_VERSION,
    osVersion: String(Platform.Version),
    model: (Platform.constants as { Model?: string }).Model,
    locale: LOCALE,
  };
}

/* ---------- App ---------- */

export const appApi = {
  config: () => api.get<AppConfig>('/app/config', { platform: PLATFORM, version: APP_VERSION }, { auth: false }),
  /** Every launch and whenever the FCM token changes. Leave `fcmToken` out when push isn't allowed. */
  registerDevice: (fcmToken?: string | null) =>
    api.put<Device>('/devices/current', {
      platform: PLATFORM,
      appVersion: APP_VERSION,
      osVersion: String(Platform.Version),
      model: (Platform.constants as { Model?: string }).Model,
      locale: LOCALE,
      ...(fcmToken ? { fcmToken } : {}),
    } satisfies Dto<'UpdateDeviceDto'>),
  /** The user turned notifications off in the OS. */
  removePushToken: () => api.del<unknown>('/devices/current/push-token'),
};

/* ---------- Auth ---------- */

export const authApi = {
  sendEmailCode: (email: string) =>
    api.post<SendCodeResponse>('/auth/email/send-code', { email } satisfies Dto<'EmailCodeSendDto'>, { auth: false }),
  async verifyEmail(p: { email: string; code: string; firstName?: string; lastName?: string; role?: Role }) {
    return api.post<AuthResponse>('/auth/email/verify', { ...p, device: await deviceInfo() }, { auth: false });
  },
  /** Email + password (demo accounts, and anyone who set a password). */
  async login(email: string, password: string) {
    return api.post<AuthResponse>('/auth/login', { email, password, device: await deviceInfo() } satisfies Dto<'LoginDto'>, { auth: false });
  },
  async register(p: { email: string; password: string; firstName: string; lastName?: string; role?: Role }) {
    return api.post<AuthResponse>('/auth/register', { ...p, device: await deviceInfo() } satisfies Dto<'RegisterDto'>, { auth: false });
  },
  /** Emails a 6-digit reset code. */
  forgotPassword: (email: string) => api.post<unknown>('/auth/password/forgot', { email } satisfies Dto<'ForgotDto'>, { auth: false }),
  resetPassword: (email: string, code: string, newPassword: string) =>
    api.post<unknown>('/auth/password/reset', { email, code, newPassword } satisfies Dto<'ResetDto'>, { auth: false }),
  logout: () => api.post<unknown>('/auth/logout', { allDevices: false } satisfies Dto<'LogoutDto'>),
  deleteAccount: () => api.del<unknown>('/auth/account', { confirm: 'DELETE' } satisfies Dto<'DeleteAccountDto'>),
};

/* ---------- Me ---------- */

export const meApi = {
  get: () => api.get<User>('/users/me'),
  setHomePlace: (place: Place | null) => api.put<User>('/users/me/home-place', { place }),
  switchRole: (role: Role) => api.post<User>('/users/me/switch-role', { role } satisfies Dto<'SwitchRoleDto'>),
  avatarUploadUrl: (contentType: ImageType) =>
    api.post<UploadTicket>('/users/me/avatar/upload-url', { contentType } satisfies Dto<'ImageUploadDto'>),
  confirmAvatar: (key: string) => api.post<User>('/users/me/avatar/confirm', { key } satisfies Dto<'ConfirmUploadDto'>),
  removeAvatar: () => api.del<User>('/users/me/avatar'),
};

export const homeApi = { get: () => api.get<Home>('/home') };

/* ---------- Search ---------- */

export const searchApi = {
  categories: (q: string) =>
    api.get<{ categories: Category[]; titles: { title: string; categoryId: string }[] }>('/categories/search', { q }),
  places: (q: string) => api.get<Place[]>('/geo/search', { q }),
  reverse: (lat: number, lng: number) => api.get<Place | null>('/geo/reverse', { lat, lng }),
};

/* ---------- Jobs (tasks) ---------- */

export type MineTab = 'active' | 'completed' | 'cancelled';

export const tasksApi = {
  photoUploadUrl: (contentType: ImageType) =>
    api.post<UploadTicket>('/tasks/photos/upload-url', { contentType } satisfies Dto<'ImageUploadRequestDto'>),
  create: (body: Dto<'CreateTaskDto'>) => api.post<Task>('/tasks', body),
  get: (id: string) => api.get<Task>(`/tasks/${id}`),
  mine: (tab: MineTab, as: Role, cursor?: string | null) =>
    api.get<TaskSummary[]>('/tasks/mine', { tab, as, cursor, limit: 20 }),
  feed: (q: { sort: 'newest' | 'nearest' | 'budget'; mySkills?: boolean; cursor?: string | null }) =>
    api.get<TaskSummary[]>('/tasks', { sort: q.sort, mySkills: q.mySkills ? 'true' : undefined, cursor: q.cursor, limit: 20 }),
  /** `reason` is required when the booked tradie cancels. */
  cancel: (id: string, reason?: string) => api.post<Task>(`/tasks/${id}/cancel`, { reason } satisfies Dto<'CancelDto'>),
  complete: (id: string) => api.post<Task>(`/tasks/${id}/complete`),
  /** Booked tradie: "Mark job as done" (the customer confirms). */
  requestCompletion: (id: string) => api.post<Task>(`/tasks/${id}/request-completion`),
  /** Customer: "Not yet" on a completion request. */
  declineCompletion: (id: string, reason: string) => api.post<Task>(`/tasks/${id}/decline-completion`, { reason }),
  /** Customer: rate the tradie once the job is completed. */
  review: (id: string, rating: number, comment?: string) => api.post<Review>(`/tasks/${id}/review`, { rating, comment: comment || undefined }),
  offers: (id: string, sort: 'best' | 'price' | 'rating') => api.get<TaskOffers>(`/tasks/${id}/offers`, { sort }),
  sendOffer: (id: string, body: Dto<'CreateOfferDto'>) => api.post<OfferDetail>(`/tasks/${id}/offers`, body),
};

/* ---------- Quotes (offers) ---------- */

export const offersApi = {
  get: (id: string) => api.get<OfferDetail>(`/offers/${id}`),
  update: (id: string, body: Dto<'UpdateOfferDto'>) => api.patch<OfferDetail>(`/offers/${id}`, body),
  withdraw: (id: string) => api.post<OfferDetail>(`/offers/${id}/withdraw`),
  /** Pass the same key when retrying after a timeout so the job can't be double-booked. */
  accept: (id: string, idempotencyKey: string) =>
    api.post<AcceptResponse>(`/offers/${id}/accept`, {}, { headers: { 'Idempotency-Key': idempotencyKey } }),
  mine: (status: 'pending' | 'accepted' | 'closed', cursor?: string | null) =>
    api.get<MyOffer[]>('/tasker/offers', { status, cursor, limit: 20 }),
};

/* ---------- Notifications (bell) ---------- */

export const notificationsApi = {
  list: (cursor?: string | null) => api.get<AppNotification[]>('/notifications', { cursor, limit: 20 }),
  unreadCount: () => api.get<{ unread: number }>('/notifications/unread-count'),
  read: (id: string) => api.post<AppNotification>(`/notifications/${id}/read`),
  readAll: () => api.post<{ unread: number }>('/notifications/read-all'),
};

/* ---------- Chat ---------- */

/** Admin only (the API checks the role). */
export const adminApi = {
  pendingIdentity: (cursor?: string | null) => api.get<PendingIdentity[]>('/admin/verifications/identity', { cursor, limit: 30 }),
  pendingLicences: (cursor?: string | null) => api.get<PendingLicence[]>('/admin/verifications/licences', { cursor, limit: 30 }),
  pendingAbn: (cursor?: string | null) => api.get<PendingAbn[]>('/admin/verifications/abn', { cursor, limit: 30 }),
  verificationFile: (userId: string) => api.get<AdminVerificationFile>(`/admin/verifications/taskers/${userId}`),
  reviewIdentity: (userId: string, decision: 'approve' | 'reject', reason?: string) =>
    api.post<AdminVerificationFile>(`/admin/verifications/identity/${userId}`, { decision, reason: reason || undefined }),
  reviewLicence: (licenceId: string, decision: 'approve' | 'reject', reason?: string) =>
    api.post<AdminVerificationFile>(`/admin/verifications/licences/${licenceId}`, { decision, reason: reason || undefined }),
  reviewAbn: (userId: string, decision: 'approve' | 'reject', reason?: string) =>
    api.post<AdminVerificationFile>(`/admin/verifications/abn/${userId}`, { decision, reason: reason || undefined }),
  settings: () => api.get<{ support?: SupportContact }>('/admin/app-config'),
  setSupport: (support: Partial<SupportContact>) => api.patch<{ support?: SupportContact }>('/admin/app-config', { support }),
};

/** Public tradie profiles (anyone signed in). */
export const taskersApi = {
  get: (userId: string) => api.get<PublicTasker>(`/taskers/${userId}`),
  reviews: (userId: string, cursor?: string | null) => api.get<Review[]>(`/taskers/${userId}/reviews`, { cursor, limit: 20 }),
};

export const rosterApi = {
  /** Booked jobs between two dates ("YYYY-MM-DD", inclusive, at most 62 days) and days off. */
  list: (from: string, to: string) => api.get<Roster>('/roster', { from, to }),
  settings: () => api.get<{ reminders: ReminderPrefs }>('/roster/settings'),
  updateSettings: (patch: Partial<ReminderPrefs>) => api.patch<{ reminders: ReminderPrefs }>('/roster/settings', patch),
  markUnavailable: (date: string) => api.put<{ date: string; unavailable: boolean; bookedJobs: number }>(`/roster/unavailable/${date}`),
  clearUnavailable: (date: string) => api.del<{ date: string; unavailable: boolean }>(`/roster/unavailable/${date}`),
  jobReminders: (taskId: string) => api.get<JobReminders>(`/tasks/${taskId}/reminders`),
  setJobReminders: (taskId: string, patch: Partial<Record<JobReminderKey, boolean>>) => api.patch<JobReminders>(`/tasks/${taskId}/reminders`, patch),
  onMyWay: (taskId: string) => api.post<{ onMyWayAt: string; notified: boolean }>(`/tasks/${taskId}/on-my-way`),
};

export const billingApi = {
  /** My plan, quotes used this month and the plans to choose from (tradies). */
  subscription: () => api.get<MySubscription>('/billing/subscription'),
  /** Returns a Stripe Checkout `url` to open in the browser, or `url: null` when the plan was switched in place. */
  choosePlan: (plan: PlanId) => api.post<{ url: string | null; subscription: MySubscription }>('/billing/subscription', { plan }),
  /** Stripe's page to update the card, see receipts or cancel. */
  portal: () => api.post<{ url: string }>('/billing/portal'),
};

export const invoicesApi = {
  /** 404 (INVOICE_NOT_FOUND) until the job is completed. */
  forTask: (taskId: string) => api.get<InvoiceSummary>(`/tasks/${taskId}/invoice`),
  mine: (cursor?: string | null) => api.get<InvoiceSummary[]>('/invoices', { cursor, limit: 20 }),
  /** A 5-minute link to the PDF. */
  download: (id: string) => api.post<{ url: string; expiresAt: string; filename: string }>(`/invoices/${id}/download`),
};

export const chatApi = {
  /** Opens (creating if needed) the chat for a quote. */
  forOffer: (offerId: string) => api.get<Conversation>(`/offers/${offerId}/conversation`),
  list: (cursor?: string | null) => api.get<Conversation[]>('/conversations', { cursor, limit: 20 }),
  get: (id: string) => api.get<Conversation>(`/conversations/${id}`),
  messages: (id: string, cursor?: string | null) => api.get<ChatMessage[]>(`/conversations/${id}/messages`, { cursor, limit: 30 }),
  send: (id: string, text: string) => api.post<ChatMessage>(`/conversations/${id}/messages`, { text }),
  read: (id: string) => api.post<{ unread: number }>(`/conversations/${id}/read`),
  unreadCount: () => api.get<{ unread: number }>('/conversations/unread-count'),
};

/* ---------- Tradie ---------- */

export const taskerApi = {
  profile: () => api.get<TaskerProfile>('/tasker/profile'),
  updateProfile: (body: Dto<'UpdateProfileDto'>) => api.patch<TaskerProfile>('/tasker/profile', body),
  setAbn: (body: Dto<'AbnDto'>) => api.put<TaskerProfile>('/tasker/abn', body),
  portfolioUploadUrl: (contentType: ImageType) =>
    api.post<UploadTicket>('/tasker/portfolio/upload-url', { contentType } satisfies Dto<'ImageUploadDto'>),
  addPortfolio: (key: string, caption?: string) =>
    api.post<unknown>('/tasker/portfolio', { key, ...(caption ? { caption } : {}) } satisfies Dto<'AddPortfolioDto'>),
  removePortfolio: (imageId: string) => api.del<unknown>(`/tasker/portfolio/${imageId}`),
};

/* ---------- Uploads ---------- */

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';
export type LocalFile = { uri: string; type: string; name?: string; /** bytes, when the picker knows it */ size?: number };

/**
 * The three-step upload used for job photos, avatars and portfolio images:
 * 1. ask the API for a one-time upload link, 2. POST the file to it, 3. hand the returned `key` back to the API.
 * This does steps 1 and 2 and returns the key. An expired link (`UPLOAD_EXPIRED`) is replaced once automatically.
 */
export async function uploadImage(
  getTicket: () => Promise<{ data: UploadTicket }>,
  file: LocalFile,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const ticket = (await getTicket()).data;
    if (file.size && ticket.maxBytes && file.size > ticket.maxBytes) {
      throw new ApiError('PAYLOAD_TOO_LARGE', `This photo is too big. The limit is ${Math.round(ticket.maxBytes / 1048576)} MB.`, 413);
    }
    try {
      return await postToTicket(ticket, file, onProgress);
    } catch (e) {
      if (attempt === 0 && e instanceof ApiError && e.code === 'UPLOAD_EXPIRED') continue;
      throw e;
    }
  }
}

/** multipart/form-data: every entry in `fields` first, the file last as `file`. No Authorization header. */
function postToTicket(ticket: UploadTicket, file: LocalFile, onProgress?: (fraction: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const form = new FormData();
    Object.entries(ticket.fields ?? {}).forEach(([k, v]) => form.append(k, v));
    const ext = file.type.split('/')[1] ?? 'jpg';
    form.append('file', { uri: file.uri, type: file.type, name: file.name ?? `${uuid()}.${ext}` } as unknown as Blob);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', ticket.url);
    xhr.timeout = 120000;
    if (onProgress) {
      xhr.upload.onprogress = ev => {
        if (ev.lengthComputable && ev.total) onProgress(ev.loaded / ev.total);
      };
    }
    xhr.onload = () => {
      let body: { success?: boolean; data?: { key?: string }; error?: { code?: string; message?: string; details?: unknown }; meta?: { requestId?: string } } | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && body?.success !== false) {
        onProgress?.(1);
        return resolve(body?.data?.key ?? ticket.key);
      }
      if (xhr.status === 413 && !body?.error) {
        return reject(new ApiError('PAYLOAD_TOO_LARGE', 'This photo is too big.', 413));
      }
      reject(
        new ApiError(
          body?.error?.code ?? 'UPLOAD_INVALID',
          body?.error?.message ?? 'The upload didn’t work. Please try again.',
          xhr.status,
          body?.error?.details,
          body?.meta?.requestId,
        ),
      );
    };
    xhr.onerror = () => reject(new ApiError('NETWORK_ERROR', 'Couldn’t upload. Check your connection and try again.', 0));
    xhr.ontimeout = () => reject(new ApiError('TIMEOUT', 'The upload took too long. Please try again.', 0));
    xhr.send(form);
  });
}
