import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { C } from '../theme';
import { IconButton } from './ui';
import { useApp } from '../state/AppState';

/** Bell with an unread dot; opens the notification list (when the server has one). */
export function BellButton({ fallbackUnread = 0 }: { fallbackUnread?: number }) {
  const { badges, config } = useApp();
  const navigation = useNavigation();
  const unread = config.features?.notifications ? badges.notifications : fallbackUnread;
  return (
    <IconButton
      icon="bell"
      label={unread ? `Notifications, ${unread} new` : 'Notifications'}
      radius={22}
      onPress={config.features?.notifications ? () => navigation.navigate('Notifications') : undefined}>
      {unread > 0 && (
        <View style={{ position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: C.orange, borderWidth: 2, borderColor: C.white }} />
      )}
    </IconButton>
  );
}
