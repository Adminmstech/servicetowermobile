import React from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Button, Glass, Screen, T } from '../components/ui';
import { Block, useApp } from '../state/AppState';

export function SplashScreen() {
  return (
    <Screen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: C.orange, borderWidth: 1, borderColor: '#D9740F', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 28px rgba(245,138,31,0.35)' }}>
          <Icon name="wrench" size={36} color={C.onOrange} />
        </View>
        <T w={800} size={24} color={C.blue}>
          TradeMate
        </T>
        <ActivityIndicator color={C.blue} />
      </View>
    </Screen>
  );
}

const COPY: Record<Block['kind'], { icon: IconName; title: string; body: string }> = {
  update: { icon: 'arrowRight', title: 'Time to update', body: 'This version of TradeMate is no longer supported. Update to keep posting jobs and getting quotes.' },
  maintenance: { icon: 'wrench', title: 'Back soon', body: 'TradeMate is down for maintenance. Please check back shortly.' },
  suspended: { icon: 'info', title: 'Account suspended', body: 'Your account has been suspended. Contact support if you think this is a mistake.' },
  offline: { icon: 'info', title: 'You’re offline', body: 'Can’t reach TradeMate. Check your connection and try again.' },
};

/** Full-screen states that stop the app: forced update, maintenance, suspension, no connection at launch. */
export function BlockScreen({ block }: { block: Block }) {
  const { retryBoot, signOut, config } = useApp();
  const copy = COPY[block.kind];
  const support = config.support?.email;

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Glass radius={28} style={{ alignItems: 'center', gap: 14, padding: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.orangeTint, borderWidth: 1, borderColor: C.orangeBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={copy.icon} size={30} color={C.orangeDeep} />
          </View>
          <T w={800} size={24} center accessibilityRole="header">
            {copy.title}
          </T>
          <T size={14} lh={1.5} color={C.muted} center>
            {block.message || copy.body}
          </T>

          {block.kind === 'update' && block.storeUrl ? (
            <Button label="Update TradeMate" style={{ alignSelf: 'stretch' }} onPress={() => Linking.openURL(block.storeUrl!)} />
          ) : null}
          {block.kind === 'maintenance' || block.kind === 'offline' ? (
            <Button label="Try again" style={{ alignSelf: 'stretch' }} onPress={retryBoot} />
          ) : null}
          {block.kind === 'suspended' ? (
            <>
              {support ? <Button label="Contact support" variant="soft" style={{ alignSelf: 'stretch' }} onPress={() => Linking.openURL(`mailto:${support}`)} /> : null}
              <Button
                label="Sign out"
                style={{ alignSelf: 'stretch' }}
                onPress={async () => {
                  await signOut({ remote: false });
                  retryBoot();
                }}
              />
            </>
          ) : null}
        </Glass>
      </View>
    </Screen>
  );
}
