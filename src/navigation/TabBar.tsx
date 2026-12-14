import React from 'react';
import { Pressable, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, glass } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { T } from '../components/ui';
import { useKeyboardVisible } from '../utils/useKeyboardVisible';
import { useApp } from '../state/AppState';

const TAB_ICONS: Record<string, IconName> = {
  Home: 'home',
  Jobs: 'jobs',
  Roster: 'calendar',
  Chat: 'chat',
  Profile: 'profile',
};

/**
 * Floating glass tab bar. Customers get the orange "post a job" button in the middle;
 * tradie accounts can't post jobs, so their five tabs share the bar evenly.
 */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const root = useNavigation();
  const keyboardOpen = useKeyboardVisible();
  const { badges, user } = useApp();
  const tradie = user?.activeRole === 'tasker';

  const tab = (index: number) => {
    const route = state.routes[index];
    const focused = state.index === index;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const e = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
        }}
        style={{
          flex: 1,
          minHeight: 50,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
          backgroundColor: focused ? 'rgba(10,77,140,0.10)' : 'transparent',
          borderWidth: 1,
          borderColor: focused ? C.border : 'transparent',
        }}
      >
        <View>
          <Icon
            name={TAB_ICONS[route.name]}
            size={21}
            strokeWidth={1.9}
            color={focused ? C.blue : C.muted}
          />
          {route.name === 'Chat' && badges.messages > 0 ? (
            <View
              accessibilityLabel={`${badges.messages} unread messages`}
              style={{
                position: 'absolute',
                top: -6,
                right: -10,
                minWidth: 18,
                height: 18,
                paddingHorizontal: 5,
                borderRadius: 9,
                backgroundColor: C.orange,
                borderWidth: 2,
                borderColor: C.white,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T w={800} size={9.5} color={C.onOrange}>
                {badges.messages > 99 ? '99+' : badges.messages}
              </T>
            </View>
          ) : null}
        </View>
        <T w={700} size={10.5} color={focused ? C.blue : C.muted}>
          {route.name}
        </T>
      </Pressable>
    );
  };

  // Hide while typing so the bar doesn't ride up on top of the keyboard.
  if (keyboardOpen) return null;

  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 14,
        paddingBottom: 14 + insets.bottom,
      }}
    >
      <View
        style={[
          glass,
          {
            flexDirection: 'row',
            alignItems: 'center',
            padding: 6,
            borderRadius: 28,
            backgroundColor: 'rgba(250,252,255,0.98)',
            borderColor: C.borderStrong,
            boxShadow:
              '0 12px 32px rgba(14,27,42,0.14), inset 0 1px 0 rgba(255,255,255,0.95)',
          },
        ]}
      >
        {tradie ? state.routes.map((_, i) => tab(i)) : null}
        {!tradie ? state.routes.slice(0, 2).map((_, i) => tab(i)) : null}
        {!tradie ? (
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Post a job"
              onPress={() => root.navigate('PostTask')}
              style={({ pressed }) => ({
                width: 54,
                height: 54,
                marginTop: -26,
                borderRadius: 20,
                backgroundColor: C.orange,
                borderWidth: 3,
                borderColor: C.white,
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 0 1px ${C.borderStrong}, 0 10px 22px rgba(245,138,31,0.45)`,
                transform: [{ scale: pressed ? 0.93 : 1 }],
              })}
            >
              <Icon
                name="plus"
                size={24}
                strokeWidth={2.6}
                color={C.onOrange}
              />
            </Pressable>
          </View>
        ) : null}
        {!tradie ? state.routes.slice(2).map((_, i) => tab(i + 2)) : null}
      </View>
    </View>
  );
}

/** Space to leave at the bottom of tab screens so content clears the floating bar. */
export const TAB_BAR_SPACE = 100;
