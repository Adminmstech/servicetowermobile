import React from 'react';
import { View } from 'react-native';
import { C } from '../theme';
import { Screen, T } from '../components/ui';
import { EmptyState } from '../components/states';
import { TAB_BAR_SPACE } from '../navigation/TabBar';

/**
 * Messaging isn't available in the API yet, so this tab is an honest placeholder – no fake conversations.
 * Contact details are shared automatically once a job is booked.
 */
export function ChatScreen() {
  return (
    <Screen bottomInset={false}>
      <View style={{ flex: 1, gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + 20 }}>
        <T w={800} size={28} ls={-0.025} accessibilityRole="header">
          Messages
        </T>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            icon="chat"
            title="Messaging is coming soon"
            body="You’ll be able to chat with tradies here. Until then, once a job is booked its details – including the address – appear in My jobs."
          />
          <T size={12} color={C.muted} center style={{ marginTop: 12 }}>
            For your safety, contact details are only shared after booking.
          </T>
        </View>
      </View>
    </Screen>
  );
}
