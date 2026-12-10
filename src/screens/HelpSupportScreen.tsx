import React from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Glass, PressCard, Screen, T, TopBar } from '../components/ui';
import { RootProps } from '../navigation/types';
import { useApp } from '../state/AppState';

/** How to reach the TradeMate team. The contact comes from the server (admins set it). */
export function HelpSupportScreen({ navigation }: RootProps<'HelpSupport'>) {
  const { config, user } = useApp();
  const s = config.support ?? {};
  const phone = s.phone?.trim();
  const email = s.email?.trim();

  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert('Couldn’t open that', url));

  return (
    <Screen>
      <TopBar title="Help & support" titleSize={18} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}>
        <T w={800} size={20}>
          How can we help{user?.firstName ? `, ${user.firstName}` : ''}?
        </T>
        <T size={14} lh={1.45} color={C.muted}>
          Questions about a job, a quote, a payment or your account? Get in touch with the TradeMate team.
        </T>

        {phone ? (
          <ContactCard
            icon="phone"
            title="Call us"
            value={phone}
            note={s.hours ?? undefined}
            onPress={() => open(`tel:${phone.replace(/[^+0-9]/g, '')}`)}
          />
        ) : null}
        {email ? <ContactCard icon="send" title="Email us" value={email} note="We usually reply within one business day." onPress={() => open(`mailto:${email}`)} /> : null}
        {!phone && !email ? (
          <Glass radius={20} style={{ padding: 16 }}>
            <T size={14} color={C.muted}>
              Support contact details aren’t available right now. Please try again later.
            </T>
          </Glass>
        ) : null}

        <Glass radius={20} style={{ gap: 8, padding: 16, marginTop: 4 }}>
          <T w={800} size={14}>
            Staying safe
          </T>
          <T size={13} lh={1.45} color={C.muted}>
            Keep messages and payments in TradeMate. Contact details are shared once a job is booked. Never pay a deposit outside the app.
          </T>
        </Glass>
      </ScrollView>
    </Screen>
  );
}

function ContactCard({ icon, title, value, note, onPress }: { icon: IconName; title: string; value: string; note?: string; onPress: () => void }) {
  return (
    <PressCard radius={20} label={`${title}: ${value}`} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
      <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={C.white} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T w={600} size={12} color={C.muted}>
          {title}
        </T>
        <T w={800} size={16}>
          {value}
        </T>
        {note ? (
          <T size={12} color={C.muted}>
            {note}
          </T>
        ) : null}
      </View>
      <Icon name="chevron" size={18} color={C.muted} />
    </PressCard>
  );
}
