import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Button, Field, Screen, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { KeyboardView } from '../components/KeyboardView';
import { ApiError, errorMessage } from '../api/client';
import { authApi } from '../api/services';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

/** Step 2 of "Forgot password?": the 6-digit code from the email plus a new password. */
export function ResetPasswordScreen({ navigation, route }: RootProps<'ResetPassword'>) {
  const { email } = route.params;
  const { signIn } = useApp();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!/^\d{6}$/.test(code)) e.code = 'Enter the 6-digit code from the email.';
    if (password.length < 8) e.newPassword = 'Use at least 8 characters.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      await authApi.resetPassword(email, code, password);
      const r = await authApi.login(email, password);
      await signIn(r.data);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'OTP_INVALID' || err.code === 'OTP_EXPIRED' || err.code === 'OTP_TOO_MANY_ATTEMPTS')) {
        setErrors({ code: errorMessage(err) });
      } else if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setErrors({ form: errorMessage(err) });
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardView>
        <TopBar title="Reset password" onBack={() => navigation.goBack()} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8 }}>
          <T size={14} lh={1.45} color={C.muted}>
            If there’s an account for <T w={700} size={14}>{email}</T>, we’ve emailed it a 6-digit code.
          </T>
          <View>
            <Field label="Code" placeholder="123456" value={code} onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" />
            <FieldError message={errors.code} />
          </View>
          <View>
            <Field label="New password" placeholder="At least 8 characters" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
            <FieldError message={errors.newPassword} />
          </View>
          <FieldError message={errors.form} />
          <Button label={busy ? 'Saving…' : 'Save and log in'} disabled={busy} onPress={submit} />
        </ScrollView>
      </KeyboardView>
    </Screen>
  );
}
