import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Button, FooterBar, Field, Screen, T, TopBar } from '../components/ui';
import { ErrorState, FieldError, LoadingState } from '../components/states';
import { KeyboardView } from '../components/KeyboardView';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { adminApi } from '../api/services';
import { RootProps } from '../navigation/types';

/** Admin: the phone, email and hours customers and tradies see under Help & support. */
export function AdminSupportScreen({ navigation }: RootProps<'AdminSupport'>) {
  const q = useApi(() => adminApi.settings(), []);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hours, setHours] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState<string>();

  useEffect(() => {
    const s = q.data?.support;
    if (!s) return;
    setPhone(s.phone ?? '');
    setEmail(s.email ?? '');
    setHours(s.hours ?? '');
  }, [q.data]);

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      await adminApi.setSupport({ phone: phone.trim() || null, email: email.trim() || null, hours: hours.trim() || null });
      Alert.alert('Saved', 'Help & support now shows these details. Apps pick them up the next time they open.');
      navigation.goBack();
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
        const fe: Record<string, string> = {};
        for (const [k, v] of Object.entries(e.fieldErrors)) fe[k.replace(/^support\./, '')] = v;
        setErrors(fe);
      } else Alert.alert('Couldn’t save', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Support contact" titleSize={18} onBack={() => navigation.goBack()} />
      {q.loading ? (
        <LoadingState />
      ) : q.error ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : (
        <KeyboardView>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <T size={13} lh={1.45} color={C.muted}>
              Customers and tradies see this under Profile → Help & support, and can tap to call or email.
            </T>
            <Field
              label="Mobile number"
              placeholder="0412 345 678"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              maxLength={20}
              focused={focus === 'phone'}
              onFocus={() => setFocus('phone')}
              onBlur={() => setFocus(undefined)}
            />
            <FieldError message={errors.phone} />
            <Field
              label="Email"
              placeholder="support@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              focused={focus === 'email'}
              onFocus={() => setFocus('email')}
              onBlur={() => setFocus(undefined)}
            />
            <FieldError message={errors.email} />
            <Field
              label="Hours (optional)"
              placeholder="Mon–Fri 9am–5pm AEST"
              value={hours}
              onChangeText={setHours}
              maxLength={120}
              focused={focus === 'hours'}
              onFocus={() => setFocus('hours')}
              onBlur={() => setFocus(undefined)}
            />
            <FieldError message={errors.hours} />
          </ScrollView>
          <FooterBar>
            <Button label={saving ? 'Saving…' : 'Save'} variant="orange" icon="check" style={{ flex: 1 }} disabled={saving} onPress={save} />
          </FooterBar>
        </KeyboardView>
      )}
    </Screen>
  );
}
