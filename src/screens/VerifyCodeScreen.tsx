import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, TextInput, View } from 'react-native';
import { C, F } from '../theme';
import { Button, Glass, Screen, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { ApiError } from '../api/client';
import { authApi } from '../api/services';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

const LEN = 6;

export function VerifyCodeScreen({ navigation, route }: RootProps<'VerifyCode'>) {
  const { email, firstName, lastName, role } = route.params;
  const { signIn } = useApp();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(route.params.resendAfterSec ?? 60);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value = code) => {
    if (value.length !== LEN || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const r = await authApi.verifyEmail({ email, code: value, firstName, lastName, role });
      await signIn(r.data); // navigator switches to the signed-in stack
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      setCode('');
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(undefined);
    try {
      const r = await authApi.sendEmailCode(email);
      setWait(r.data?.resendAfterSec ?? 60);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Couldn’t resend the code.');
    }
  };

  return (
    <Screen bottomInset={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
        <TopBar title="" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, gap: 14, paddingHorizontal: 22, paddingTop: 8 }}>
          <T w={800} size={28} lh={1.15} ls={-0.025} accessibilityRole="header">
            Check your <T w={800} size={28} color={C.blue}>email</T>
          </T>
          <T size={14} lh={1.5} color={C.muted}>
            We sent a 6-digit code to <T w={700} size={14}>{email}</T>.
          </T>

          <Pressable onPress={() => input.current?.focus()} accessibilityLabel="Enter the 6-digit code" style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {Array.from({ length: LEN }, (_, i) => {
              const active = i === code.length && !busy;
              return (
                <Glass
                  key={i}
                  radius={16}
                  style={[
                    { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)' },
                    active && { borderColor: C.blue, borderWidth: 1.5, boxShadow: '0 0 0 4px rgba(10,77,140,0.12)' },
                  ]}>
                  <T w={800} size={24} color={C.blue}>
                    {code[i] ?? ''}
                  </T>
                </Glass>
              );
            })}
          </Pressable>
          <TextInput
            ref={input}
            autoFocus
            value={code}
            onChangeText={t => {
              const v = t.replace(/\D/g, '').slice(0, LEN);
              setCode(v);
              if (v.length === LEN) verify(v);
            }}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={LEN}
            style={{ position: 'absolute', opacity: 0, height: 1, width: 1, fontFamily: F[500] }}
          />
          <FieldError message={error} />

          <Button label={busy ? 'Checking…' : 'Verify'} disabled={busy || code.length !== LEN} onPress={() => verify()} />
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            {wait > 0 ? (
              <T w={600} size={13} color={C.muted}>
                Resend code in {wait}s
              </T>
            ) : (
              <Pressable accessibilityRole="button" onPress={resend} hitSlop={10}>
                <T w={700} size={13} color={C.blue} style={{ textDecorationLine: 'underline' }}>
                  Resend code
                </T>
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
