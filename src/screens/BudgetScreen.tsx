import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Button, FooterBar, Glass, IconTile, Pill, Screen, StepProgress, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { ApiError, errorMessage } from '../api/client';
import { tasksApi } from '../api/services';
import { JobDraft, useApp } from '../state/AppState';
import { centsPreview } from '../utils/format';
import { RootProps } from '../navigation/types';
import { TIMES_OF_DAY } from './PostTaskScreen';

const PICKS = [15000, 25000, 40000, 60000];
const STEP1 = ['title', 'categoryId', 'dateMode', 'date', 'timeOfDay'];
const STEP3 = ['place', 'streetAddress', 'description', 'photoKeys'];

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Summary of the user's own choices (the API returns its own labels once posted). */
export function whenLabel(d: Pick<JobDraft, 'dateMode' | 'date' | 'timeOfDay'>) {
  let day = 'Flexible date';
  if (d.dateMode !== 'flexible' && d.date) {
    const [y, m, dd] = d.date.split('-').map(Number);
    const dt = new Date(y, m - 1, dd);
    day = `${d.dateMode === 'before' ? 'Before' : 'On'} ${DOW[dt.getDay()]} ${dd} ${MON[m - 1]}`;
  }
  const tod = TIMES_OF_DAY.find(s => s.id === d.timeOfDay)?.label;
  return tod ? `${day} · ${tod}` : day;
}

/** `place.lat` → `place`, `photoKeys.2` → `photoKeys`. */
const rootField = (path: string) => path.split(/[.[]/)[0];

export function BudgetScreen({ navigation }: RootProps<'Budget'>) {
  const { draft, setDraft, resetDraft, categories, config, offerPush } = useApp();
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string>();
  const [budgetError, setBudgetError] = useState<string>();
  const submitted = useRef(false);
  const category = categories.find(c => c.id === draft.categoryId);

  const review: { icon: IconName; text: string }[] = useMemo(
    () => [
      { icon: 'wrench', text: [draft.title || 'Untitled job', category?.name].filter(Boolean).join(' · ') },
      { icon: 'calendar', text: whenLabel(draft) },
      { icon: 'pin', text: draft.place?.label ?? 'No suburb chosen' },
      ...(config.features?.uploads
        ? [{ icon: 'camera' as IconName, text: draft.photos.length ? `${draft.photos.length} photo${draft.photos.length > 1 ? 's' : ''}` : 'No photos' }]
        : [{ icon: 'info' as IconName, text: draft.streetAddress.trim() ? 'Street address added – only your booked tradie sees it' : 'No street address' }]),
    ],
    [draft, category, config.features?.uploads],
  );

  const post = async () => {
    if (posting || submitted.current) return;
    if (!draft.place || !draft.categoryId) return navigation.popTo(!draft.categoryId ? 'PostTask' : 'Details', undefined);
    setError(undefined);
    setBudgetError(undefined);
    setPosting(true);
    try {
      const r = await tasksApi.create({
        title: draft.title.trim(),
        description: draft.description.trim(),
        categoryId: draft.categoryId,
        dateMode: draft.dateMode,
        date: draft.dateMode === 'flexible' ? null : draft.date,
        timeOfDay: draft.timeOfDay,
        place: {
          label: draft.place.label,
          suburb: draft.place.suburb,
          state: draft.place.state,
          postcode: draft.place.postcode,
          lat: draft.place.lat,
          lng: draft.place.lng,
        },
        streetAddress: draft.streetAddress.trim() || null,
        budgetCents: draft.budgetCents,
        photoKeys: config.features?.uploads ? draft.photos.filter(p => p.status === 'done' && p.key).map(p => p.key!) : [],
      });
      submitted.current = true;
      const id = r.data.id;
      navigation.reset({ index: 1, routes: [{ name: 'Tabs', params: { screen: 'Jobs' } }, { name: 'Quotes', params: { taskId: id } }] });
      resetDraft();
      offerPush();
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'VALIDATION_FAILED' || e.code === 'CONTACT_INFO_NOT_ALLOWED')) {
        const fe: Record<string, string> = {};
        Object.entries(e.fieldErrors).forEach(([path, msg]) => {
          const k = rootField(path);
          if (!fe[k]) fe[k] = msg;
        });
        const keys = Object.keys(fe);
        if (keys.some(k => STEP1.includes(k))) return navigation.popTo('PostTask', { errors: fe });
        if (keys.some(k => STEP3.includes(k))) return navigation.popTo('Details', { errors: fe });
        if (fe.budgetCents) return setBudgetError(fe.budgetCents);
        // CONTACT_INFO_NOT_ALLOWED without a path almost always comes from the description.
        if (e.code === 'CONTACT_INFO_NOT_ALLOWED') return navigation.popTo('Details', { errors: { description: e.message } });
      }
      setError(errorMessage(e));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Screen bottomInset={false}>
      <TopBar title="Post a job" onBack={() => navigation.goBack()} right={<Pill label="Step 4 of 4" />} />
      <StepProgress active={3} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
        <T w={800} size={25} lh={1.15} ls={-0.02} accessibilityRole="header">
          Set your budget
        </T>

        <Glass radius={24} style={{ gap: 12, padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View style={{ gap: 2 }}>
              <T w={700} size={12} color={C.muted}>
                Your budget (AUD)
              </T>
              <T w={800} size={44} ls={-0.03} color={C.blue}>
                {centsPreview(draft.budgetCents)}
              </T>
            </View>
            <Pill label="incl. GST" bg={C.blueSoft} color={C.blue} w={700} style={{ marginBottom: 8 }} />
          </View>
          <View>
            <Slider
              accessibilityLabel="Budget amount"
              minimumValue={5000}
              maximumValue={100000}
              step={1000}
              value={draft.budgetCents}
              onValueChange={v => setDraft({ budgetCents: Math.round(v) })}
              minimumTrackTintColor={C.blue}
              maximumTrackTintColor={C.blueSoft2}
              thumbTintColor={C.blue}
              style={{ height: 32, marginHorizontal: -8 }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T w={600} size={11} color={C.muted}>
                $50
              </T>
              <T w={600} size={11} color={C.muted}>
                $1,000
              </T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {PICKS.map(v => {
              const on = v === draft.budgetCents;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setDraft({ budgetCents: v })}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 12,
                    borderWidth: 1.5,
                    borderColor: on ? C.orange : C.line,
                    backgroundColor: on ? C.orangeTint : C.white,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <T w={700} size={13} color={on ? C.orangeText : C.ink}>
                    {centsPreview(v)}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <FieldError message={budgetError} />
        </Glass>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.orangeTint, borderWidth: 1, borderColor: C.orangeBorder }}>
          <Icon name="info" size={18} color={C.orangeDeep} />
          <T w={600} size={12} lh={1.4} color={C.orangeInk} style={{ flex: 1 }}>
            Tradies can quote above or below your budget – you choose.
          </T>
        </View>

        <Glass style={{ gap: 10, paddingVertical: 14, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T w={800} size={14}>
              Review your job
            </T>
            <Pressable accessibilityRole="button" onPress={() => navigation.popTo('PostTask', undefined)} hitSlop={10}>
              <T w={800} size={12} color={C.blue}>
                Edit
              </T>
            </Pressable>
          </View>
          {review.map(r => (
            <View key={r.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile icon={r.icon} size={30} radius={10} bg={C.blueSoft} color={C.blue} iconSize={16} />
              <T w={600} size={13} style={{ flex: 1 }}>
                {r.text}
              </T>
            </View>
          ))}
        </Glass>
        <FieldError message={error} />
      </ScrollView>
      <FooterBar>
        <Button label="Back" variant="soft" size={15} style={{ width: 100 }} onPress={() => navigation.goBack()} />
        <Button label={posting ? 'Posting…' : 'Post job · it’s free'} variant="orange" disabled={posting} style={{ flex: 1 }} onPress={post} />
      </FooterBar>
    </Screen>
  );
}
