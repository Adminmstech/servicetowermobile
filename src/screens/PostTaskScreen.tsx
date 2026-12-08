import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { C, glass, selectedBlue } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Button, Field, FooterBar, Pill, Screen, Segmented, StepProgress, T, TopBar } from '../components/ui';
import { FieldError, categoryIcon } from '../components/states';
import type { DateMode, TimeOfDay } from '../api/types';
import { useApp } from '../state/AppState';
import { upcomingDays } from '../utils/format';
import { RootProps } from '../navigation/types';

export const TIMES_OF_DAY: { id: TimeOfDay; label: string; sub: string; icon: IconName }[] = [
  { id: 'morning', label: 'Morning', sub: 'Before 10am', icon: 'morning' },
  { id: 'midday', label: 'Midday', sub: '10am–2pm', icon: 'midday' },
  { id: 'afternoon', label: 'Arvo', sub: '2pm–6pm', icon: 'arvo' },
  { id: 'evening', label: 'Evening', sub: 'After 6pm', icon: 'evening' },
];

export function PostTaskScreen({ navigation, route }: RootProps<'PostTask'>) {
  const { draft, setDraft, categories } = useApp();
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const serverErrors = route.params?.errors ?? {};
  const days = useMemo(() => upcomingDays(14, 0), []);

  const category = categories.find(c => c.id === draft.categoryId);
  const suggestions = useMemo(() => {
    const src = category ? [category] : categories;
    return Array.from(new Set(src.flatMap(c => c.suggestedTitles ?? []))).slice(0, 6);
  }, [category, categories]);

  const errors = {
    title: draft.title.trim().length < 3 ? 'Give your job a short title (at least 3 characters).' : undefined,
    categoryId: !draft.categoryId ? 'Pick the trade you need.' : undefined,
    date: draft.dateMode !== 'flexible' && !draft.date ? 'Pick a date.' : undefined,
  };
  const valid = !errors.title && !errors.categoryId && !errors.date;
  const show = (k: keyof typeof errors) => serverErrors[k] ?? (touched ? errors[k] : undefined);

  const next = () => {
    setTouched(true);
    if (valid) {
      navigation.setParams({ errors: undefined });
      navigation.navigate('Details');
    }
  };

  return (
    <Screen bottomInset={false}>
      <TopBar title="Post a job" onBack={() => navigation.goBack()} right={<Pill label="Step 1 of 4" />} />
      <StepProgress active={0} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
        <T w={800} size={25} lh={1.15} ls={-0.02} accessibilityRole="header">
          What do you need done?
        </T>

        <View style={{ gap: 4 }}>
          <Field
            label="Job title"
            right={`${draft.title.length}/60`}
            placeholder="Fix leaking kitchen tap"
            value={draft.title}
            onChangeText={t => setDraft({ title: t.slice(0, 60) })}
            maxLength={60}
            focused={focused}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            containerStyle={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 18, gap: 4 }}
            inputStyle={{ fontSize: 16, fontFamily: 'PlusJakartaSans-Bold' }}
          />
          <FieldError message={show('title')} />
        </View>

        {suggestions.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {suggestions.map(s => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={`Use title ${s}`}
                onPress={() => setDraft({ title: s.slice(0, 60) })}
                style={({ pressed }) => [
                  glass,
                  { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 999 },
                  draft.title === s && { borderColor: C.orange, backgroundColor: C.orangeTint },
                  pressed && { transform: [{ scale: 0.95 }] },
                ]}>
                <Icon name="plus" size={12} strokeWidth={2.6} color={C.orange} />
                <T w={700} size={12}>
                  {s}
                </T>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ gap: 8 }}>
          <T w={800} size={14}>
            Which trade?
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {categories.map(c => {
              const on = c.id === draft.categoryId;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setDraft({ categoryId: c.id })}
                  style={({ pressed }) => [
                    on ? selectedBlue : glass,
                    { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 14 },
                    pressed && { transform: [{ scale: 0.95 }] },
                  ]}>
                  <Icon name={categoryIcon(c)} size={16} color={on ? C.white : C.blue} />
                  <T w={700} size={13} color={on ? C.white : C.ink}>
                    {c.name}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
          {!categories.length && (
            <T size={12} color={C.muted}>
              Trades couldn’t be loaded. Go back and pull down on Home to retry.
            </T>
          )}
          <FieldError message={show('categoryId')} />
        </View>

        <View style={{ gap: 8 }}>
          <T w={800} size={14}>
            When do you need it?
          </T>
          <Segmented<DateMode>
            value={draft.dateMode}
            onChange={m => setDraft({ dateMode: m, date: m === 'flexible' ? null : draft.date })}
            options={[
              { id: 'on', label: 'On date' },
              { id: 'before', label: 'Before' },
              { id: 'flexible', label: 'Flexible' },
            ]}
          />
        </View>

        {draft.dateMode !== 'flexible' && (
          <View style={{ gap: 4 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {days.map((d, i) => {
                const on = d.iso === draft.date;
                return (
                  <Pressable
                    key={d.iso}
                    accessibilityRole="radio"
                    accessibilityLabel={i === 0 ? `Today, ${d.label}` : d.label}
                    accessibilityState={{ selected: on }}
                    onPress={() => setDraft({ date: d.iso })}
                    style={({ pressed }) => [
                      on ? selectedBlue : glass,
                      { width: 52, alignItems: 'center', gap: 2, paddingVertical: 9, borderRadius: 16 },
                      pressed && { transform: [{ scale: 0.95 }] },
                    ]}>
                    <T w={600} size={11} color={on ? C.white : C.muted}>
                      {i === 0 ? 'Today' : d.dow}
                    </T>
                    <T w={800} size={18} color={on ? C.white : C.ink}>
                      {d.num}
                    </T>
                    <T w={600} size={10} color={on ? 'rgba(255,255,255,0.85)' : C.muted}>
                      {d.mon}
                    </T>
                  </Pressable>
                );
              })}
            </ScrollView>
            <FieldError message={show('date') ?? serverErrors.dateMode} />
          </View>
        )}

        <View style={{ gap: 8 }}>
          <T w={800} size={14}>
            Time of day <T size={14} color={C.muted}>(optional)</T>
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TIMES_OF_DAY.map(s => {
              const on = s.id === draft.timeOfDay;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => setDraft({ timeOfDay: on ? null : s.id })}
                  style={({ pressed }) => [
                    on ? { backgroundColor: C.orangeTint, boxShadow: '0 6px 16px rgba(245,138,31,0.22)' } : glass,
                    { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 16, borderWidth: 1.5, borderColor: on ? C.orange : C.border },
                    pressed && { transform: [{ scale: 0.95 }] },
                  ]}>
                  <Icon name={s.icon} size={20} strokeWidth={1.9} color={on ? C.orangeDeep : C.blue} />
                  <T w={700} size={12}>
                    {s.label}
                  </T>
                  <T size={10} color={C.muted}>
                    {s.sub}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <FieldError message={serverErrors.timeOfDay} />
        </View>
      </ScrollView>
      <FooterBar>
        <Button label="Cancel" variant="soft" size={15} style={{ width: 100 }} onPress={() => navigation.goBack()} />
        <Button label="Continue" icon="arrowRight" style={{ flex: 1 }} onPress={next} />
      </FooterBar>
    </Screen>
  );
}
