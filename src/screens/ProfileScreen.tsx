import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Glass, IconTile, Pill, Screen, Segmented, T } from '../components/ui';
import { ApiError, errorMessage } from '../api/client';
import { authApi, ImageType, meApi, uploadImage } from '../api/services';
import type { Role } from '../api/types';
import { useApp } from '../state/AppState';
import { initials } from '../utils/format';
import { APP_VERSION } from '../api/config';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';

type Row = { icon: IconName; label: string; sub?: string; onPress?: () => void; danger?: boolean };

export function ProfileScreen({ navigation }: TabProps<'Profile'>) {
  const { user, config, signOut, switchRole, setUser } = useApp();
  const [busy, setBusy] = useState<null | 'role' | 'logout' | 'delete'>(null);
  /** null = idle; 0–1 = avatar upload progress. */
  const [avatarProgress, setAvatarProgress] = useState<number | null>(null);
  if (!user) return null;

  const uploadsOn = !!config.features?.uploads;

  const pickAvatar = async () => {
    const res = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
      maxWidth: 1200,
      maxHeight: 1200,
      // iOS: JPEG instead of HEIC.
      assetRepresentationMode: 'compatible',
    });
    const a = res.assets?.[0];
    if (!a?.uri) return;
    const type: ImageType = a.type === 'image/png' || a.type === 'image/webp' ? a.type : 'image/jpeg';
    setAvatarProgress(0);
    try {
      const key = await uploadImage(() => meApi.avatarUploadUrl(type), { uri: a.uri, type, size: a.fileSize }, setAvatarProgress);
      const r = await meApi.confirmAvatar(key);
      if (r.data?.id) setUser(r.data);
    } catch (e) {
      Alert.alert('Couldn’t update your photo', errorMessage(e));
    } finally {
      setAvatarProgress(null);
    }
  };

  const removeAvatar = async () => {
    setAvatarProgress(0);
    try {
      const r = await meApi.removeAvatar();
      if (r.data?.id) setUser(r.data);
    } catch (e) {
      Alert.alert('Couldn’t remove your photo', errorMessage(e));
    } finally {
      setAvatarProgress(null);
    }
  };

  const editAvatar = () => {
    if (avatarProgress !== null) return;
    if (!user.avatar) {
      pickAvatar();
      return;
    }
    Alert.alert('Profile photo', undefined, [
      { text: 'Choose a new photo', onPress: pickAvatar },
      { text: 'Remove photo', style: 'destructive', onPress: removeAvatar },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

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
  const isAdmin = !!user.roles?.includes('admin');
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
          { icon: 'bell', label: 'Job reminders', sub: 'Evening before, 1 hour before, run-sheet', onPress: () => navigation.navigate('ReminderSettings') },
        ] as Row[])
      : []),
    ...(isAdmin
      ? ([
          { icon: 'check', label: 'Admin · Verifications', sub: 'ID checks, licences and ABNs to review', onPress: () => navigation.navigate('AdminVerifications') },
          { icon: 'phone', label: 'Admin · Support contact', sub: support?.phone ?? 'Set the number users can call', onPress: () => navigation.navigate('AdminSupport') },
        ] as Row[])
      : []),
    { icon: 'info', label: 'Help & support', sub: support?.phone ?? support?.email ?? undefined, onPress: () => navigation.navigate('HelpSupport') },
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
          <Pressable
            disabled={!uploadsOn}
            onPress={editAvatar}
            accessibilityRole="button"
            accessibilityLabel={user.avatar ? 'Change profile photo' : 'Add a profile photo'}>
            <Avatar initials={user.initials ?? initials(user.firstName ?? '', user.lastName ?? '')} image={user.avatar} size={62} radius={20} />
            {avatarProgress !== null ? (
              <View style={{ position: 'absolute', inset: 0, borderRadius: 20, backgroundColor: 'rgba(14,27,42,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                {avatarProgress > 0 ? (
                  <T w={800} size={13} color={C.white}>
                    {Math.round(avatarProgress * 100)}%
                  </T>
                ) : (
                  <ActivityIndicator color={C.white} />
                )}
              </View>
            ) : uploadsOn ? (
              <View
                style={{
                  position: 'absolute',
                  right: -4,
                  bottom: -4,
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: C.orange,
                  borderWidth: 2,
                  borderColor: C.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name="camera" size={13} strokeWidth={2.4} color={C.onOrange} />
              </View>
            ) : null}
          </Pressable>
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
