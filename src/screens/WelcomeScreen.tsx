import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, glass } from '../theme';
import { Icon } from '../components/Icon';
import { Button, Field, GradientBg, Segmented, T } from '../components/ui';
import { FieldError } from '../components/states';
import { KeyboardView } from '../components/KeyboardView';
import { ApiError, errorMessage } from '../api/client';
import { authApi } from '../api/services';
import type { Role } from '../api/types';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function WelcomeScreen({ navigation, route }: RootProps<'Welcome'>) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'signup' | 'login'>(route.params?.mode ?? 'signup');
  const [role, setRole] = useState<Role>('poster');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { config, signIn } = useApp();
  const codeLogin = config.features?.emailLogin !== false;
  // Log in with an emailed code (default) or a password (demo accounts / people who set one).
  const [method, setMethod] = useState<'code' | 'password'>(codeLogin ? 'code' : 'password');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const signup = mode === 'signup';
  const withPassword = !signup && method === 'password';

  const passwordLogin = async () => {
    setBusy(true);
    try {
      const r = await authApi.login(email.trim(), password);
      await signIn(r.data); // navigator switches to the signed-in stack
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_CREDENTIALS') setErrors({ password: err.message });
      else if (err instanceof ApiError && err.code === 'PASSWORD_NOT_SET') {
        setErrors({ form: `${err.message}. We’ll email you a code instead.` });
        setMethod('code');
      } else if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setErrors({ form: errorMessage(err) });
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!EMAIL_RE.test(email.trim())) return setErrors({ email: 'Enter your email first, then tap “Forgot password?”.' });
    setBusy(true);
    try {
      await authApi.forgotPassword(email.trim());
      navigation.navigate('ResetPassword', { email: email.trim() });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (signup && !first.trim()) e.firstName = 'Enter your first name.';
    if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address.';
    if (withPassword && !password) e.password = 'Enter your password.';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (withPassword) return passwordLogin();

    setBusy(true);
    try {
      const r = await authApi.sendEmailCode(email.trim());
      navigation.navigate('VerifyCode', {
        email: email.trim(),
        ...(signup ? { firstName: first.trim(), lastName: last.trim() || undefined, role } : {}),
        resendAfterSec: r.data?.resendAfterSec,
      });
    } catch (err) {
      const fe = err instanceof ApiError ? err.fieldErrors : {};
      setErrors(Object.keys(fe).length ? fe : { form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardView>
      <GradientBg />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top }} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1, gap: 12, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: C.orange, borderWidth: 1, borderColor: '#D9740F', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="wrench" size={20} color={C.onOrange} />
            </View>
            <T w={800} size={17} ls={-0.01} color={C.blue}>
              TradeMate
            </T>
          </View>

          {signup && <Hero />}

          <T w={800} size={31} lh={1.12} ls={-0.025} accessibilityRole="header" style={!signup ? { marginTop: 40 } : null}>
            {signup ? (
              <>
                Get it fixed by a <T w={800} size={31} color={C.blue}>local tradie.</T>
              </>
            ) : (
              <>
                Welcome <T w={800} size={31} color={C.blue}>back.</T>
              </>
            )}
          </T>
          <T size={14} lh={1.45} color={C.muted}>
            {signup ? 'Post a job, compare quotes, book in a tap.' : withPassword ? 'Log in with your email and password.' : 'We’ll email you a 6-digit code to log in.'}
          </T>
        </View>

        <View
          style={[
            glass,
            {
              gap: 12,
              paddingHorizontal: 20,
              paddingTop: 18,
              paddingBottom: 22 + insets.bottom,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderBottomWidth: 0,
              backgroundColor: 'rgba(255,255,255,0.86)',
              borderColor: C.borderStrong,
              boxShadow: '0 -10px 30px rgba(14,27,42,0.10), inset 0 1px 0 rgba(255,255,255,0.95)',
            },
          ]}>
          {signup && (
            <>
              <Segmented<Role>
                pill
                height={42}
                value={role}
                onChange={setRole}
                options={[
                  { id: 'poster', label: 'I need a tradie' },
                  { id: 'tasker', label: 'I’m a tradie' },
                ]}
              />
              <T size={12} lh={1.4} color={C.muted} center>
                {role === 'tasker' ? 'Tradie accounts quote for jobs and can’t post them.' : 'Customer accounts post jobs and get quotes.'} You can’t change this later.
              </T>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="First name" placeholder="Emma" value={first} onChangeText={setFirst} autoComplete="given-name" maxLength={50} />
                  <FieldError message={errors.firstName} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Last name" placeholder="Collins" value={last} onChangeText={setLast} autoComplete="family-name" maxLength={50} />
                  <FieldError message={errors.lastName} />
                </View>
              </View>
            </>
          )}
          <View>
            <Field
              label="Email"
              placeholder="you@example.com.au"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType={withPassword ? 'next' : 'go'}
              onSubmitEditing={withPassword ? undefined : submit}
            />
            <FieldError message={errors.email} />
          </View>
          {withPassword && (
            <View>
              <Field
                label="Password"
                placeholder="Your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              <FieldError message={errors.password} />
              <Pressable onPress={forgot} accessibilityRole="button" hitSlop={10} style={{ alignSelf: 'flex-end', marginTop: 6 }}>
                <T w={700} size={13} color={C.blue}>
                  Forgot password?
                </T>
              </Pressable>
            </View>
          )}
          <FieldError message={errors.form} />
          <Button
            label={
              busy
                ? withPassword
                  ? 'Logging in…'
                  : 'Please wait…'
                : signup
                  ? role === 'poster'
                    ? 'Create account'
                    : 'Join as a tradie'
                  : withPassword
                    ? 'Log in'
                    : 'Email me a code'
            }
            icon={busy ? undefined : 'arrowRight'}
            disabled={busy}
            onPress={submit}
          />
          {!signup && codeLogin && (
            <Pressable
              onPress={() => {
                setErrors({});
                setMethod(withPassword ? 'code' : 'password');
              }}
              accessibilityRole="button"
              hitSlop={10}
              style={{ alignSelf: 'center' }}>
              <T w={700} size={13} color={C.blue}>
                {withPassword ? 'Email me a code instead' : 'Use a password instead'}
              </T>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            <T size={13} color={C.muted}>
              {signup ? 'Already a member? ' : 'New to TradeMate? '}
            </T>
            <Pressable
              onPress={() => {
                setErrors({});
                setMode(signup ? 'login' : 'signup');
              }}
              accessibilityRole="button"
              hitSlop={10}>
              <T w={700} size={13} color={C.blue} style={{ textDecorationLine: 'underline' }}>
                {signup ? 'Log in' : 'Create an account'}
              </T>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardView>
  );
}

/** Decorative illustration from the welcome design (not data). */
function Hero() {
  return (
    <View style={{ height: 196 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[glass, { position: 'absolute', left: 0, top: 14, width: 210, gap: 8, padding: 14, borderRadius: 20, transform: [{ rotate: '-3deg' }] }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" size={16} color={C.white} />
          </View>
          <View>
            <T w={700} size={13}>
              Quotes from local tradies
            </T>
            <T size={11} color={C.muted}>
              Verified · rated by customers
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <T w={800} size={20} color={C.blue}>
            Fixed price
          </T>
          <T w={600} size={11} color={C.muted}>
            incl. GST
          </T>
        </View>
      </View>
      <View style={[glass, { position: 'absolute', right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, transform: [{ rotate: '4deg' }] }]}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={14} strokeWidth={3} color={C.onOrange} />
        </View>
        <T w={700} size={12}>
          Booked in a tap
        </T>
      </View>
      <View style={{ position: 'absolute', right: 4, bottom: 6, width: 190, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 }}>
        <Chip label="Plumbing" />
        <Chip label="Electrical" bg={C.blue} border={C.blueDeep} color={C.white} />
        <Chip label="Tiling" />
        <Chip label="Air con" bg={C.orangeTint} border={C.orangeBorder} color={C.orangeText} />
      </View>
    </View>
  );
}

function Chip({ label, bg, border, color = C.ink }: { label: string; bg?: string; border?: string; color?: string }) {
  return (
    <View style={[bg ? { backgroundColor: bg, borderWidth: 1, borderColor: border } : glass, { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999 }]}>
      <T w={700} size={12} color={color}>
        {label}
      </T>
    </View>
  );
}
