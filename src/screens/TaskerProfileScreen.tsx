import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { C } from '../theme';
import { Icon } from '../components/Icon';
import { Button, Field, FooterBar, Glass, Screen, T, TopBar } from '../components/ui';
import { ErrorState, FieldError, LoadingState } from '../components/states';
import { PortfolioSection } from '../components/PortfolioSection';
import { KeyboardView } from '../components/KeyboardView';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { taskerApi } from '../api/services';
import type { CategoryRef, Dto, TaskerProfile } from '../api/types';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

type Area = NonNullable<Dto<'UpdateProfileDto'>['serviceArea']>;

const skillId = (s: string | CategoryRef) => (typeof s === 'string' ? s : s.id);

/** The ABN field's shape isn't documented yet: accept a plain string or an object. */
function abnOf(p: TaskerProfile) {
  const a = p.abn;
  if (!a) return { abn: '', businessName: p.businessName ?? '', status: undefined as string | undefined };
  if (typeof a === 'string') return { abn: a, businessName: p.businessName ?? '', status: undefined };
  return { abn: a.abn ?? '', businessName: a.businessName ?? p.businessName ?? '', status: a.status };
}

export function TaskerProfileScreen({ navigation, route }: RootProps<'TaskerProfile'>) {
  const { categories, config, pickedServiceArea, setPickedServiceArea } = useApp();
  const q = useApi(() => taskerApi.profile(), []);
  const p = q.data;

  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [years, setYears] = useState('');
  const [area, setArea] = useState<Area | null>(null);
  const [available, setAvailable] = useState(true);
  const [abn, setAbn] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [gst, setGst] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Seed the form once, when the profile first arrives (later updates, e.g. portfolio, mustn't wipe edits).
  const seeded = useRef(false);
  useEffect(() => {
    if (!p || seeded.current) return;
    seeded.current = true;
    setHeadline(p.headline ?? '');
    setBio(p.bio ?? '');
    setSkills((p.skills ?? []).map(skillId));
    setYears(p.yearsExperience != null ? String(p.yearsExperience) : '');
    setArea(p.serviceArea ?? null);
    setAvailable(p.available ?? true);
    const a = abnOf(p);
    setAbn(a.abn);
    setBusinessName(a.businessName);
    setGst(!!p.gstRegistered);
  }, [p]);

  // Result from the location picker.
  useEffect(() => {
    if (!pickedServiceArea) return;
    setArea(a => ({ label: pickedServiceArea.label, lat: pickedServiceArea.lat, lng: pickedServiceArea.lng, radiusKm: a?.radiusKm ?? 20 }));
    setPickedServiceArea(null);
  }, [pickedServiceArea, setPickedServiceArea]);

  const missing = p?.completion?.missing ?? route.params?.missing ?? [];
  const abnDigits = abn.replace(/\s/g, '');
  const savedAbn = p ? abnOf(p) : { abn: '', businessName: '' };
  const abnChanged = abnDigits !== savedAbn.abn.replace(/\s/g, '') || gst !== !!p?.gstRegistered || businessName !== savedAbn.businessName;

  const save = async () => {
    const e: Record<string, string> = {};
    if (years && !/^\d{1,2}$/.test(years)) e.yearsExperience = 'Enter whole years, e.g. 8.';
    if (abnDigits && !/^\d{11}$/.test(abnDigits)) e.abn = 'An ABN has 11 digits.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      let next: TaskerProfile | null = null;
      const r = await taskerApi.updateProfile({
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        skills,
        yearsExperience: years ? Number(years) : null,
        serviceArea: area,
        available,
      });
      next = r.data;
      if (abnDigits && abnChanged) {
        const a = await taskerApi.setAbn({ abn: abnDigits, businessName: businessName.trim() || undefined, gstRegistered: gst });
        next = a.data ?? next;
      }
      if (next) q.setData(next);
      else q.refresh();
      const left = next?.completion?.missing ?? [];
      if (left.length) Alert.alert('Saved', `Still needed before you can quote: ${left.join(', ')}.`);
      else navigation.goBack();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_ABN') setErrors({ abn: err.message });
      else if (err instanceof ApiError && err.code === 'CONTACT_INFO_NOT_ALLOWED' && !Object.keys(err.fieldErrors).length) setErrors({ bio: err.message });
      else if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else Alert.alert('Couldn’t save', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (q.loading || (!p && !q.error))
    return (
      <Screen>
        <TopBar title="Tradie profile" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  if (!p)
    return (
      <Screen>
        <TopBar title="Tradie profile" onBack={() => navigation.goBack()} />
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      </Screen>
    );

  const maxSkills = config.limits?.skills ?? 20;
  const toggleSkill = (id: string) =>
    setSkills(s => (s.includes(id) ? s.filter(x => x !== id) : s.length >= maxSkills ? s : [...s, id]));

  return (
    <Screen bottomInset={false}>
      <TopBar title="Tradie profile" titleSize={18} onBack={() => navigation.goBack()} />
      <KeyboardView>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
          {missing.length ? (
            <Glass radius={18} style={{ flexDirection: 'row', gap: 10, padding: 14, borderColor: C.orangeBorder, backgroundColor: '#FFF6EC' }}>
              <Icon name="info" size={18} color={C.orangeDeep} />
              <T size={13} lh={1.45} style={{ flex: 1 }}>
                Finish these to start quoting: <T w={800} size={13}>{missing.join(', ')}</T>
              </T>
            </Glass>
          ) : null}

          <Section title="About you">
            <Field label="Headline" placeholder="e.g. Licensed plumber, 10 yrs local" value={headline} onChangeText={setHeadline} maxLength={80} />
            <FieldError message={errors.headline} />
            <Field label="Bio" placeholder="What you do and how you work" value={bio} onChangeText={setBio} multiline inputStyle={{ minHeight: 90, textAlignVertical: 'top' }} />
            <FieldError message={errors.bio} />
            <Field label="Years of experience" placeholder="e.g. 8" keyboardType="number-pad" value={years} onChangeText={setYears} maxLength={2} />
            <FieldError message={errors.yearsExperience} />
          </Section>

          <Section title="Skills">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.map(c => {
                const on = skills.includes(c.id);
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() => toggleSkill(c.id)}
                    style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? C.blue : C.borderStrong, backgroundColor: on ? C.blue : 'rgba(255,255,255,0.8)' }}>
                    <T w={700} size={13} color={on ? C.white : C.ink}>
                      {c.name}
                    </T>
                  </Pressable>
                );
              })}
              {!categories.length && (
                <T size={13} color={C.muted}>
                  Trades couldn’t be loaded. Pull down on Home and try again.
                </T>
              )}
            </View>
            <FieldError message={errors.skills} />
          </Section>

          <Section title="Service area">
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('LocationPicker', { purpose: 'serviceArea' })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: C.borderStrong, backgroundColor: 'rgba(255,255,255,0.85)' }}>
              <Icon name="pin" size={18} color={C.orange} />
              <T w={700} size={14} style={{ flex: 1 }} color={area ? C.ink : C.placeholder}>
                {area?.label ?? 'Choose your base suburb'}
              </T>
              <Icon name="chevron" size={16} strokeWidth={2.2} color={C.muted} />
            </Pressable>
            {area ? (
              <View style={{ gap: 4 }}>
                <T w={700} size={13}>
                  Travel up to {area.radiusKm} km
                </T>
                <Slider
                  accessibilityLabel="Travel radius in kilometres"
                  minimumValue={5}
                  maximumValue={100}
                  step={5}
                  value={area.radiusKm}
                  onValueChange={v => setArea(a => (a ? { ...a, radiusKm: v } : a))}
                  minimumTrackTintColor={C.blue}
                  maximumTrackTintColor={C.blueSoft2}
                  thumbTintColor={C.orange}
                />
              </View>
            ) : null}
            <FieldError message={errors.serviceArea ?? errors['serviceArea.radiusKm']} />
            <Row label="Available for new jobs" value={available} onChange={setAvailable} />
          </Section>

          {config.features?.uploads ? (
            <Section title="Portfolio">
              <PortfolioSection
                images={p.portfolio ?? []}
                max={config.limits?.portfolioImages ?? 12}
                onChange={portfolio => q.setData(prev => (prev ? { ...prev, portfolio } : prev))}
              />
            </Section>
          ) : null}

          <Section title="Business (ABN)">
            <Field label="ABN" placeholder="11 digits" keyboardType="number-pad" value={abn} onChangeText={setAbn} maxLength={14} />
            <FieldError message={errors.abn} />
            <Field label="Business name (optional)" value={businessName} onChangeText={setBusinessName} />
            <FieldError message={errors.businessName} />
            <Row label="Registered for GST" value={gst} onChange={setGst} />
            {abnOf(p).status ? (
              <T size={12} color={C.muted}>
                ABN status: {abnOf(p).status}
              </T>
            ) : null}
          </Section>
        </ScrollView>
      </KeyboardView>
      <FooterBar>
        <Button label={saving ? 'Saving…' : 'Save profile'} disabled={saving} style={{ flex: 1 }} onPress={save} />
      </FooterBar>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Glass radius={22} style={{ gap: 10, padding: 16 }}>
      <T w={800} size={15}>
        {title}
      </T>
      {children}
    </Glass>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
      <T w={700} size={14}>
        {label}
      </T>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.blue, false: C.line }} thumbColor={C.white} accessibilityLabel={label} />
    </View>
  );
}
