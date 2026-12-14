import React, { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { C } from '../theme';
import { Icon } from './Icon';
import { Button, Glass, T } from './ui';
import { useApi } from '../api/hooks';
import { errorMessage } from '../api/client';
import { rosterApi } from '../api/services';
import type { JobReminderKey } from '../api/types';
import { addToCalendar } from '../native/calendar';
import { untilLabel } from '../utils/calendarDates';

const at = (iso: string) =>
  new Date(iso).toLocaleString('en-AU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

const ROWS: { key: JobReminderKey; title: string }[] = [
  { key: 'evening', title: 'Evening before' },
  { key: 'hour', title: '1 hour before' },
  { key: 'fifteen', title: '15 minutes before' },
];

/**
 * For the tradie booked on a job: this job's reminders, "Add to phone calendar" and
 * "I'm on my way" (tells the customer; shown on the day of the job).
 */
export function BookedJobTools({
  taskId,
  customerName,
  onOpenDefaults,
}: {
  taskId: string;
  customerName?: string;
  onOpenDefaults: () => void;
}) {
  const q = useApi(() => rosterApi.jobReminders(taskId), [taskId]);
  const [onWayBusy, setOnWayBusy] = useState(false);
  const r = q.data;
  if (!r) return null;

  const startsAt = Date.parse(r.calendar.startsAt);
  const now = Date.now();
  const sameDay =
    new Date(startsAt).toDateString() === new Date(now).toDateString();
  const showOnWay =
    (sameDay || startsAt - now <= 4 * 3600_000) &&
    now < startsAt + 2 * 3600_000;

  const toggle = async (key: JobReminderKey, value: boolean) => {
    const before = r;
    q.setData({ ...r, reminders: { ...r.reminders, [key]: value } });
    try {
      const res = await rosterApi.setJobReminders(taskId, { [key]: value });
      q.setData(res.data);
    } catch (e) {
      q.setData(before);
      Alert.alert('Couldn’t change the reminder', errorMessage(e));
    }
  };

  const onMyWay = async () => {
    setOnWayBusy(true);
    try {
      const res = await rosterApi.onMyWay(taskId);
      q.setData({ ...r, onMyWayAt: res.data.onMyWayAt });
      Alert.alert(
        res.data.notified ? 'Customer told' : 'Already sent',
        res.data.notified
          ? `${customerName ?? 'The customer'} knows you’re on the way.`
          : 'You let them know a few minutes ago.',
      );
    } catch (e) {
      Alert.alert('Couldn’t send', errorMessage(e));
    } finally {
      setOnWayBusy(false);
    }
  };

  return (
    <>
      <Glass
        radius={22}
        style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 4,
          }}
        >
          <T w={800} size={14}>
            Remind me
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenDefaults}
            hitSlop={10}
          >
            <T w={700} size={12} color={C.blue}>
              Defaults
            </T>
          </Pressable>
        </View>
        {ROWS.map((row, i) => {
          const when = Date.parse(r.at[row.key]);
          const sent = r.sent.includes(row.key);
          const past = when <= now;
          const sub = sent
            ? 'Sent'
            : past
            ? 'Time has passed'
            : at(r.at[row.key]);
          return (
            <View
              key={row.key}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: C.divider,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <T w={700} size={14}>
                  {row.title}
                </T>
                <T size={12} color={C.muted}>
                  {sub}
                </T>
              </View>
              <Switch
                value={r.reminders[row.key]}
                disabled={sent || past}
                onValueChange={v => toggle(row.key, v)}
                trackColor={{ true: C.blue, false: C.line }}
                thumbColor={C.white}
                accessibilityLabel={`${row.title} reminder`}
              />
            </View>
          );
        })}
      </Glass>

      {r.calendarPrompt ? (
        <Button
          label="Add to phone calendar"
          iconLeft="calendar"
          variant="glass"
          height={48}
          radius={16}
          size={15}
          onPress={() =>
            addToCalendar(r.calendar).catch(() =>
              Alert.alert('Couldn’t open your calendar'),
            )
          }
        />
      ) : null}

      {showOnWay ? (
        <Glass
          radius={20}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 14,
          }}
        >
          <Icon name="pin" size={20} color={C.orangeDeep} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w={800} size={14}>
              {r.onMyWayAt
                ? 'Customer knows you’re coming'
                : `Starts ${untilLabel(r.calendar.startsAt)}`}
            </T>
            <T size={12} color={C.muted}>
              {r.onMyWayAt
                ? `Sent at ${new Date(r.onMyWayAt).toLocaleTimeString('en-AU', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}`
                : `Let ${
                    customerName ?? 'the customer'
                  } know you’re on the way.`}
            </T>
          </View>
          <Button
            label={onWayBusy ? 'Sending…' : 'I’m on my way'}
            variant="orange"
            height={42}
            radius={14}
            size={13}
            disabled={onWayBusy}
            onPress={onMyWay}
          />
        </Glass>
      ) : null}
    </>
  );
}
