/** One function per backend call used by the app. Paths and bodies follow the Swagger docs. */
import { Platform } from 'react-native';
import { api } from './client';
import { APP_VERSION, LOCALE, PLATFORM } from './config';
import { secureStore } from './secureStore';
import { uuid } from '../utils/uuid';
import type {
  AcceptResponse,
  AppConfig,
  AuthResponse,
  Category,
  Dto,
  Home,
  OfferDetail,
  OfferSummary,
  Place,
  Role,
  SendCodeResponse,
  Task,
  TaskerProfile,
  TaskOffers,
  TaskSummary,
  UploadTicket,
  User,
} from './types';

export async function deviceInfo() {
  return {
    deviceId: await secureStore.getDeviceId(),
    platform: PLATFORM,
    appVersion: APP_VERSION,
    locale: LOCALE,
    // fcmToken: added when push notifications land.
  };
}

/* ---------- App ---------- */

export const appApi = {
  config: () => api.get<AppConfig>('/app/config', { platform: PLATFORM, version: APP_VERSION }, { auth: false }),
  registerDevice: () =>
    api.put<unknown>('/devices/current', {
      platform: PLATFORM,
      appVersion: APP_VERSION,
      osVersion: String(Platform.Version),
      model: (Platform.constants as { Model?: string }).Model,
      locale: LOCALE,
    } satisfies Dto<'UpdateDeviceDto'>),
};

/* ---------- Auth ---------- */

export const authApi = {
  sendEmailCode: (email: string) =>
    api.post<SendCodeResponse>('/auth/email/send-code', { email } satisfies Dto<'EmailCodeSendDto'>, { auth: false }),
  async verifyEmail(p: { email: string; code: string; firstName?: string; lastName?: string; role?: Role }) {
    return api.post<AuthResponse>('/auth/email/verify', { ...p, device: await deviceInfo() }, { auth: false });
  },
  logout: () => api.post<unknown>('/auth/logout', { allDevices: false } satisfies Dto<'LogoutDto'>),
  deleteAccount: () => api.del<unknown>('/auth/account', { confirm: 'DELETE' } satisfies Dto<'DeleteAccountDto'>),
};

/* ---------- Me ---------- */

export const meApi = {
  get: () => api.get<User>('/users/me'),
  setHomePlace: (place: Place | null) => api.put<User>('/users/me/home-place', { place }),
  switchRole: (role: Role) => api.post<User>('/users/me/switch-role', { role } satisfies Dto<'SwitchRoleDto'>),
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
  photoUploadUrl: (contentType: 'image/jpeg' | 'image/png' | 'image/webp') =>
    api.post<UploadTicket>('/tasks/photos/upload-url', { contentType } satisfies Dto<'ImageUploadRequestDto'>),
  create: (body: Dto<'CreateTaskDto'>) => api.post<Task>('/tasks', body),
  get: (id: string) => api.get<Task>(`/tasks/${id}`),
  mine: (tab: MineTab, as: Role, cursor?: string | null) =>
    api.get<TaskSummary[]>('/tasks/mine', { tab, as, cursor, limit: 20 }),
  feed: (q: { sort: 'newest' | 'nearest' | 'budget'; mySkills?: boolean; cursor?: string | null }) =>
    api.get<TaskSummary[]>('/tasks', { sort: q.sort, mySkills: q.mySkills ? 'true' : undefined, cursor: q.cursor, limit: 20 }),
  cancel: (id: string, reason?: string) => api.post<Task>(`/tasks/${id}/cancel`, { reason } satisfies Dto<'CancelDto'>),
  complete: (id: string) => api.post<Task>(`/tasks/${id}/complete`),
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
    api.get<OfferSummary[]>('/tasker/offers', { status, cursor, limit: 20 }),
};

/* ---------- Tradie ---------- */

export const taskerApi = {
  profile: () => api.get<TaskerProfile>('/tasker/profile'),
  updateProfile: (body: Dto<'UpdateProfileDto'>) => api.patch<TaskerProfile>('/tasker/profile', body),
  setAbn: (body: Dto<'AbnDto'>) => api.put<TaskerProfile>('/tasker/abn', body),
};

/* ---------- Uploads ---------- */

/**
 * Upload a local file to a presigned S3 POST: every entry in `fields` first, the file last as `file`.
 * Returns the `key` to send back to the API.
 */
export async function uploadToTicket(ticket: UploadTicket, file: { uri: string; type: string; name?: string }) {
  const form = new FormData();
  Object.entries(ticket.fields ?? {}).forEach(([k, v]) => form.append(k, v));
  form.append('file', { uri: file.uri, type: file.type, name: file.name ?? `${uuid()}.jpg` } as unknown as Blob);
  const res = await fetch(ticket.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return ticket.key;
}
