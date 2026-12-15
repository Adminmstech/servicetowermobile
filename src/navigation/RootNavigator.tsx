import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './navigationRef';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { C } from '../theme';
import { RootStackParamList, TabParamList } from './types';
import { TabBar } from './TabBar';
import { useApp } from '../state/AppState';
import { BlockScreen, SplashScreen } from '../screens/SystemScreens';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { VerifyCodeScreen } from '../screens/VerifyCodeScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ChatThreadScreen } from '../screens/ChatThreadScreen';
import { TradieProfileScreen } from '../screens/TradieProfileScreen';
import { RateJobScreen } from '../screens/RateJobScreen';
import { HelpSupportScreen } from '../screens/HelpSupportScreen';
import { AdminVerificationsScreen } from '../screens/AdminVerificationsScreen';
import { AdminReviewScreen } from '../screens/AdminReviewScreen';
import { AdminSupportScreen } from '../screens/AdminSupportScreen';
import { RosterScreen } from '../screens/RosterScreen';
import { ReminderSettingsScreen } from '../screens/ReminderSettingsScreen';
import { PlanScreen } from '../screens/PlanScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { TaskerFeedScreen } from '../screens/TaskerFeedScreen';
import { PostTaskScreen } from '../screens/PostTaskScreen';
import { DetailsScreen } from '../screens/DetailsScreen';
import { BudgetScreen } from '../screens/BudgetScreen';
import { QuotesScreen } from '../screens/QuotesScreen';
import { BookingScreen } from '../screens/BookingScreen';
import { MyJobsScreen } from '../screens/MyJobsScreen';
import { JobDetailScreen } from '../screens/JobDetailScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { SendQuoteScreen } from '../screens/SendQuoteScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { TaskerProfileScreen } from '../screens/TaskerProfileScreen';
import { MyQuotesScreen } from '../screens/MyQuotesScreen';
import { LocationPickerScreen } from '../screens/LocationPickerScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.canvas, primary: C.blue } };

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

function Tabs() {
  const { user } = useApp();
  const tradie = user?.activeRole === 'tasker';
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={renderTabBar}>
      <Tab.Screen name="Home" component={tradie ? TaskerFeedScreen : HomeScreen} />
      <Tab.Screen name="Jobs" component={MyJobsScreen} />
      {tradie ? <Tab.Screen name="Roster" component={RosterScreen} /> : null}
      <Tab.Screen name="Chat" component={ChatScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { status, block } = useApp();

  if (block) return <BlockScreen block={block} />;
  if (status === 'booting') return <SplashScreen />;

  return (
    <NavigationContainer ref={navigationRef} theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {status === 'signedOut' ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="PostTask" component={PostTaskScreen} />
            <Stack.Screen name="Details" component={DetailsScreen} />
            <Stack.Screen name="Budget" component={BudgetScreen} />
            <Stack.Screen name="Quotes" component={QuotesScreen} />
            <Stack.Screen name="Booking" component={BookingScreen} />
            <Stack.Screen name="JobDetail" component={JobDetailScreen} />
            <Stack.Screen name="SendQuote" component={SendQuoteScreen} />
            <Stack.Screen name="TaskerProfile" component={TaskerProfileScreen} />
            <Stack.Screen name="MyQuotes" component={MyQuotesScreen} />
            <Stack.Screen name="LocationPicker" component={LocationPickerScreen} options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
            <Stack.Screen name="TradieProfile" component={TradieProfileScreen} />
            <Stack.Screen name="RateJob" component={RateJobScreen} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
            <Stack.Screen name="AdminVerifications" component={AdminVerificationsScreen} />
            <Stack.Screen name="AdminReview" component={AdminReviewScreen} />
            <Stack.Screen name="AdminSupport" component={AdminSupportScreen} />
            <Stack.Screen name="ReminderSettings" component={ReminderSettingsScreen} />
            <Stack.Screen name="Plan" component={PlanScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
