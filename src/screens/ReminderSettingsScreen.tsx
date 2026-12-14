import React from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../components/Icon';
import { Glass, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { useApi } from '../api/hooks';
import { errorMessage } from '../api/client';
import { rosterApi } from '../api/services';
import type { ReminderPrefs } from '../api/types';
import { RootProps } from '../navigation/types';
import { hhmmLabel } from '../utils/calendarDates';

const EVENING_TIMES = ['17:00', '18:00', '19:00', '20:00'];
const MORNING_TIMES = ['05:30', '06:00', '06:30', '07:00', '07:30'];
const QUIET_STARTS = ['20:00', '21:00', '22:00'];
const QUIET_ENDS = ['05:00', '06:00', '07:00'];

/** Default job reminders for every new booking (each job can override them). */
export function ReminderSettingsScreen({
  navigation,
}: RootProps<'ReminderSettings'>) {
  const q = useApi(() => rosterApi.settings(), []);
  const p = q.data?.reminders;

  const save = async (patch: Partial<ReminderPrefs>) => {
    if (!q.data) return;
    const before = q.data;
    q.setData({ reminders: { ...before.reminders, ...patch } });
    try {
      const r = await rosterApi.updateSettings(patch);
      q.setData(r.data);
    } catch (e) {
      q.setData(before);
      Alert.alert('Couldn’t save', errorMessage(e));
    }
  };

  return (
    <Screen>
      <TopBar
        title="Job reminders"
        titleSize={18}
        onBack={() => navigation.goBack()}
      />
      {q.loading && !p ? (
        <LoadingState />
      ) : q.error || !p ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            gap: 8,
            paddingHorizontal: 20,
            paddingTop: 4,
            paddingBottom: 32,
          }}
        >
          <T size={14} lh={1.45} color={C.muted}>
            Used for every new booking. You can change them on each job.
          </T>

          <Section title="Before each job" />
          <Glass radius={20} style={{ paddingHorizontal: 14 }}>
            <Row
              title="Evening before"
              sub={`At ${hhmmLabel(p.eveningTime)}`}
              value={p.eveningBefore}
              onChange={v => save({ eveningBefore: v })}
            />
            {p.eveningBefore ? (
              <Times
                options={EVENING_TIMES}
                value={p.eveningTime}
                onPick={t => save({ eveningTime: t })}
              />
            ) : null}
            <Row
              title="1 hour before"
              sub="Includes the address and directions"
              value={p.hourBefore}
              onChange={v => save({ hourBefore: v })}
              divider
            />
            <Row
              title="15 minutes before"
              sub="Last nudge before you start"
              value={p.fifteenBefore}
              onChange={v => save({ fifteenBefore: v })}
              divider
            />
          </Glass>

          <Section title="Daily run-sheet" />
          <Glass radius={20} style={{ paddingHorizontal: 14 }}>
            <Row
              title="Morning run-sheet"
              sub={`Today’s jobs in order at ${hhmmLabel(
                p.morningTime,
              )}. Skipped on days with no jobs.`}
              value={p.morningSummary}
              onChange={v => save({ morningSummary: v })}
            />
            {p.morningSummary ? (
              <Times
                options={MORNING_TIMES}
                value={p.morningTime}
                onPick={t => save({ morningTime: t })}
              />
            ) : null}
          </Glass>

          <Section title="Calendar & quiet hours" />
          <Glass radius={20} style={{ paddingHorizontal: 14 }}>
            <Row
              title="Offer to add bookings to my calendar"
              sub="Shows “Add to phone calendar” on each booked job"
              value={p.calendarPrompt}
              onChange={v => save({ calendarPrompt: v })}
            />
            <Row
              title="Quiet hours"
              sub={`${hhmmLabel(p.quietStart)} – ${hhmmLabel(
                p.quietEnd,
              )}. Evening reminders and the run-sheet wait. Reminders right before a job still come through.`}
              value={p.quietHours}
              onChange={v => save({ quietHours: v })}
              divider
            />
            {p.quietHours ? (
              <View style={{ gap: 6, paddingBottom: 12 }}>
                <T w={600} size={12} color={C.muted}>
                  From
                </T>
                <Times
                  options={QUIET_STARTS}
                  value={p.quietStart}
                  onPick={t => save({ quietStart: t })}
                  bare
                />
                <T w={600} size={12} color={C.muted}>
                  Until
                </T>
                <Times
                  options={QUIET_ENDS}
                  value={p.quietEnd}
                  onPick={t => save({ quietEnd: t })}
                  bare
                />
              </View>
            ) : null}
          </Glass>

          <View
            style={{
              marginTop: 8,
              flexDirection: 'row',
              gap: 10,
              alignItems: 'flex-start',
              backgroundColor: C.orangeTint,
              borderWidth: 1,
              borderColor: C.orangeBorder,
              borderRadius: 16,
              padding: 12,
            }}
          >
            <Icon name="info" size={18} color={C.orangeText} />
            <T
              w={600}
              size={12}
              lh={1.45}
              color={C.orangeInk}
              style={{ flex: 1 }}
            >
              Changes and cancellations are always sent. Reminders need
              notifications turned on for TradeMate in your phone settings.
            </T>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

function Section({ title }: { title: string }) {
  return (
    <T
      w={800}
      size={12}
      ls={0.05}
      color={C.muted}
      style={{ marginTop: 10, textTransform: 'uppercase' }}
    >
      {title}
    </T>
  );
}

function Row({
  title,
  sub,
  value,
  onChange,
  divider,
}: {
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
  divider?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: C.divider,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T w={700} size={14}>
          {title}
        </T>
        <T size={12} lh={1.4} color={C.muted}>
          {sub}
        </T>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: C.blue, false: C.line }}
        thumbColor={C.white}
        accessibilityLabel={title}
      />
    </View>
  );
}

function Times({
  options,
  value,
  onPick,
  bare,
}: {
  options: string[];
  value: string;
  onPick: (t: string) => void;
  bare?: boolean;
}) {
  const all = options.includes(value) ? options : [...options, value].sort();
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        paddingBottom: bare ? 0 : 12,
      }}
    >
      {all.map(t => {
        const on = t === value;
        return (
          <Pressable
            key={t}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => !on && onPick(t)}
            style={{
              height: 36,
              paddingHorizontal: 12,
              borderRadius: 12,
              justifyContent: 'center',
              backgroundColor: on ? C.blue : C.white,
              borderWidth: 1,
              borderColor: on ? C.blueDeep : C.borderStrong,
            }}
          >
            <T w={700} size={13} color={on ? C.white : C.blue}>
              {hhmmLabel(t)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
