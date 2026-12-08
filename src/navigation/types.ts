import { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Role } from '../api/types';

export type TabParamList = {
  Home: undefined;
  Jobs: undefined;
  Chat: undefined;
  Profile: undefined;
};

export type LocationPurpose = 'home' | 'job' | 'serviceArea';

export type RootStackParamList = {
  // Signed out
  Welcome: { mode?: 'signup' | 'login' } | undefined;
  VerifyCode: { email: string; firstName?: string; lastName?: string; role?: Role; resendAfterSec?: number };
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
