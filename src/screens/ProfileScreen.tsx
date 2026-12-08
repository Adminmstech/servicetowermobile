import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Glass, IconTile, Pill, Screen, Segmented, T } from '../components/ui';
import { ApiError, errorMessage } from '../api/client';
import { authApi } from '../api/services';
import type { Role } from '../api/types';
import { useApp } from '../state/AppState';
import { initials } from '../utils/format';
import { APP_VERSION } from '../api/config';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';

type Row = { icon: IconName; label: string; sub?: string; onPress?: () => void; danger?: boolean };

export function ProfileScreen({ navigation }: TabProps<'Profile'>) {
  const { user, config, signOut, switchRole } = useApp();
  const [busy, setBusy] = useState<null | 'role' | 'logout' | 'delete'>(null);
  if (!user) return null;

  const role = user.activeRole;
  const name = user.displayName ?? ([user.firstName, user.lastName].filter(Boolean).join(' ') || 'Your account');

  const changeRole = async (r: Role) => {
    if (r === role || busy) return;
    setBusy('role');
    try {
      await switchRole(r);
      navigation.navigate('Home');
    } catch (e) {
      Alert.alert('Couldn’t switch mode', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const logout = () =>
    Alert.alert('Log out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          setBusy('logout');
          await signOut({ remote: true });
        },
      },
    ]);

  const deleteAccount = async () => {
    setBusy('delete');
    try {
      await authApi.deleteAccount();
      await signOut({ remote: false });
    } catch (e) {
      setBusy(null);
      if (e instanceof ApiError && e.code === 'ACCOUNT_DELETION_BLOCKED') {
        const d = e.details as { reasons?: (string | { message?: string })[] } | (string | { message?: string })[] | undefined;
        const list = (Array.isArray(d) ? d : d?.reasons ?? []).map(x => (typeof x === 'string' ? x : x?.message)).filter(Boolean);
        Alert.alert('You can’t delete your account yet', [e.message, ...list.map(x => `• ${x}`)].join('\n'));
      } else Alert.alert('Couldn’t delete your account', errorMessage(e));
    }
  };

  const confirmDelete = () =>
    Alert.alert('Delete your account?', 'This permanently removes your profile, jobs and quotes. It can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteAccount },
    ]);

  const support = config.support;
  const rows: Row[] = [
    {
      icon: 'pin',
      label: role === 'tasker' ? 'Home suburb' : 'Your suburb',
      sub: user.homePlace?.label ?? 'Not set',
      onPress: () => navigation.navigate('LocationPicker', { purpose: 'home' }),
    },
    { icon: 'jobs', label: 'My jobs', onPress: () => navigation.navigate('Jobs') },
    ...(role === 'tasker'
      ? ([
          { icon: 'wrench', label: 'Tradie profile', sub: 'Skills, service area, ABN', onPress: () => navigation.navigate('TaskerProfile') },
          { icon: 'send', label: 'My quotes', onPress: () => navigation.navigate('MyQuotes') },
        ] as Row[])
      : []),
    ...(support?.email || support?.url
      ? ([
          {
            icon: 'info',
            label: 'Help & support',
            sub: support.email,
            onPress: () => Linking.openURL(support.url ?? `mailto:${support.email}`).catch(() => {}),
          },
        ] as Row[])
      : []),
    { icon: 'logout', label: 'Log out', onPress: logout },
    { icon: 'close', label: 'Delete account', onPress: confirmDelete, danger: true },
  ];

  return (
    <Screen bottomInset={false}>
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + 20 }}>
        <T w={800} size={28} ls={-0.025} accessibilityRole="header">
          Profile
        </T>
        <Glass radius={24} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
          <Avatar initials={user.initials ?? initials(user.firstName ?? '', user.lastName ?? '')} size={62} radius={20} />
          <View style={{ flex: 1, gap: 3 }}>
            <T w={800} size={18}>
              {name}
            </T>
            <T w={600} size={13} color={C.muted}>
              {user.email || 'No email added'}
            </T>
          </View>
          {role === 'tasker' && <Pill label="TRADIE" bg={C.orange} color={C.onOrange} size={11} />}
        </Glass>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T w={800} size={14} style={{ flex: 1 }}>
              I’m using TradeMate to…
            </T>
            {busy === 'role' && <ActivityIndicator size="small" color={C.blue} />}
          </View>
          <Segmented<Role>
            value={role}
            onChange={changeRole}
            options={[
              { id: 'poster', label: 'Get jobs done' },
              { id: 'tasker', label: 'Find work' },
            ]}
          />
        </View>

        <Glass radius={24} style={{ paddingVertical: 6 }}>
          {rows.map((r, i) => (
            <Pressable
              key={r.label}
              accessibilityRole="button"
              onPress={r.onPress}
              disabled={!!busy}
              style={({ pressed }) => [
                { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14 },
                i > 0 && { borderTopWidth: 1, borderTopColor: 'rgba(10,77,140,0.08)' },
                pressed && { backgroundColor: C.blueSoft },
              ]}>
              <IconTile icon={r.icon} size={36} radius={12} bg={r.danger ? '#FDECEA' : C.blueSoft} color={r.danger ? '#B42318' : C.blue} iconSize={18} />
              <View style={{ flex: 1 }}>
                <T w={700} size={14} color={r.danger ? '#B42318' : C.ink}>
                  {r.label}
                </T>
                {r.sub ? (
                  <T size={12} color={C.muted} numberOfLines={1}>
                    {r.sub}
                  </T>
                ) : null}
              </View>
              {(busy === 'logout' && r.icon === 'logout') || (busy === 'delete' && r.danger) ? (
                <ActivityIndicator size="small" color={C.blue} />
              ) : (
                <Icon name="chevron" size={16} strokeWidth={2.2} color={C.muted} />
              )}
            </Pressable>
          ))}
        </Glass>
        <T size={11} color={C.muted} center>
          TradeMate {APP_VERSION}
        </T>
      </ScrollView>
    </Screen>
  );
}
