import { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Role } from '../api/types';

export type TabParamList = {
  Home: undefined;
  Jobs: undefined;
  /** Tradies only: booked jobs by week / month. */
  Roster: undefined;
  Chat: undefined;
  Profile: undefined;
};

export type LocationPurpose = 'home' | 'job' | 'serviceArea';

export type RootStackParamList = {
  // Signed out
  Welcome: { mode?: 'signup' | 'login' } | undefined;
  VerifyCode: { email: string; firstName?: string; lastName?: string; role?: Role; resendAfterSec?: number };
  ResetPassword: { email: string };
  // Signed in
  Tabs: NavigatorScreenParams<TabParamList>;
  /** `errors` = field errors from a failed submit, keyed by API field path. */
  PostTask: { errors?: Record<string, string> } | undefined;
  Details: { errors?: Record<string, string> } | undefined;
  Budget: undefined;
  Quotes: { taskId: string };
  Booking: { offerId: string; taskId?: string };
  JobDetail: { taskId: string };
  SendQuote: { taskId: string };
  TaskerProfile: { missing?: string[] } | undefined;
  MyQuotes: undefined;
  LocationPicker: { purpose: LocationPurpose };
  Notifications: undefined;
  /** Open by conversation, or by quote (the chat is created on first open). */
  ChatThread: { conversationId?: string; offerId?: string; title?: string };
  /** A tradie's public profile: photo, rating, reviews, portfolio. */
  TradieProfile: { userId: string; name?: string };
  /** Customer rates the booked tradie after the job is done. */
  RateJob: { taskId: string; name?: string };
  /** Contact the TradeMate team. */
  HelpSupport: undefined;
  /** Admin: ID, licence and ABN checks waiting for review. */
  AdminVerifications: undefined;
  /** Admin: one tradie's documents, approve or reject. */
  AdminReview: { userId: string; name?: string };
  /** Admin: the support phone/email shown in Help & support. */
  AdminSupport: undefined;
  /** Tradie: default job reminders. */
  ReminderSettings: undefined;
  Plan: undefined;
};

export type RootProps<K extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, K>;

export type TabProps<K extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, K>,
  NativeStackScreenProps<RootStackParamList>
>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
