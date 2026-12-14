import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { C, heroBlue } from '../theme';
import { Icon } from '../components/Icon';
import {
  Avatar,
  Glass,
  IconButton,
  Pill,
  Screen,
  Segmented,
  T,
} from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { personInitials, refreshControl } from '../components/jobs';
import { useApi, useRefreshOnFocus } from '../api/hooks';
import { errorMessage } from '../api/client';
import { rosterApi } from '../api/services';
import type { RosterJob } from '../api/types';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';
import {
  addDaysYmd,
  addMonths,
  dayLabel,
  dayOfMonth,
  firstOfMonth,
  lastOfMonth,
  mondayOf,
  monthLabel,
  todayYmd,
  untilLabel,
  weekdayIndex,
  weekdayShort,
  weekLabel,
} from '../utils/calendarDates';

type Mode = 'week' | 'month';
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Tradie roster: booked jobs by week or month, days off, and what's next today. */
export function RosterScreen({ navigation }: TabProps<'Roster'>) {
  const today = todayYmd();
  const [mode, setMode] = useState<Mode>('week');
  const [selected, setSelected] = useState(today);
  const [busyDay, setBusyDay] = useState(false);

  const from = mode === 'week' ? mondayOf(selected) : firstOfMonth(selected);
  const to = mode === 'week' ? addDaysYmd(from, 6) : lastOfMonth(selected);
  const q = useApi(() => rosterApi.list(from, to), [from, to]);
  useRefreshOnFocus(q.refresh);

  const byDay = useMemo(() => {
    const m = new Map<string, RosterJob[]>();
    for (const j of q.data?.jobs ?? [])
      m.set(j.date, [...(m.get(j.date) ?? []), j]);
    return m;
  }, [q.data]);
  const off = useMemo(() => new Set(q.data?.unavailable ?? []), [q.data]);

  const dayJobs = byDay.get(selected) ?? [];
  const nextUp =
    selected === today
      ? dayJobs.find(
          j => j.status === 'assigned' && Date.parse(j.endsAt) > Date.now(),
        )
      : undefined;
  const rest = dayJobs.filter(j => j !== nextUp);
  const isOff = off.has(selected);

  const shift = (dir: 1 | -1) =>
    setSelected(
      mode === 'week'
        ? addDaysYmd(selected, 7 * dir)
        : addMonths(selected, dir),
    );

  const toggleOff = async () => {
    setBusyDay(true);
    try {
      if (isOff) {
        await rosterApi.clearUnavailable(selected);
      } else {
        const r = await rosterApi.markUnavailable(selected);
        if (r.data.bookedJobs > 0) {
          Alert.alert(
            'Day marked unavailable',
            `You still have ${r.data.bookedJobs} job${
              r.data.bookedJobs > 1 ? 's' : ''
            } booked that day. They stay booked – message the customer if you need to change the time.`,
          );
        }
      }
      q.refresh();
    } catch (e) {
      Alert.alert('Couldn’t update that day', errorMessage(e));
    } finally {
      setBusyDay(false);
    }
  };

  return (
    <Screen bottomInset={false}>
      <ScrollView
        refreshControl={refreshControl(q.refreshing, q.refresh)}
        contentContainerStyle={{
          gap: 14,
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: TAB_BAR_SPACE + 20,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <T w={800} size={28} ls={-0.025} accessibilityRole="header">
            My roster
          </T>
          <IconButton
            icon="bell"
            label="Reminder settings"
            color={C.blue}
            onPress={() => navigation.navigate('ReminderSettings')}
          />
        </View>

        <Segmented<Mode>
          pill
          value={mode}
          onChange={setMode}
          options={[
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' },
          ]}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w={800} size={16} style={{ flex: 1 }}>
            {mode === 'week' ? weekLabel(from) : monthLabel(from)}
          </T>
          {selected !== today ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelected(today)}
              style={{
                paddingHorizontal: 10,
                height: 36,
                justifyContent: 'center',
              }}
            >
              <T w={700} size={13} color={C.blue}>
                Today
              </T>
            </Pressable>
          ) : null}
          <IconButton
            icon="back"
            size={38}
            radius={12}
            label={mode === 'week' ? 'Previous week' : 'Previous month'}
            color={C.blue}
            onPress={() => shift(-1)}
          />
          <IconButton
            icon="chevron"
            size={38}
            radius={12}
            label={mode === 'week' ? 'Next week' : 'Next month'}
            color={C.blue}
            onPress={() => shift(1)}
          />
        </View>

        {mode === 'week' ? (
          <WeekStrip
            monday={from}
            selected={selected}
            today={today}
            byDay={byDay}
            off={off}
            onPick={setSelected}
          />
        ) : (
          <MonthGrid
            first={from}
            selected={selected}
            today={today}
            byDay={byDay}
            off={off}
            onPick={setSelected}
          />
        )}

        {q.loading && !q.data ? (
          <LoadingState label="Loading your roster…" />
        ) : q.error && !q.data ? (
          <ErrorState error={q.error} onRetry={q.reload} />
        ) : (
          <>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <View style={{ flex: 1 }}>
                <T w={800} size={17}>
                  {selected === today
                    ? `Today · ${dayLabel(selected)}`
                    : dayLabel(selected)}
                </T>
                <T w={600} size={12} color={C.muted}>
                  {isOff
                    ? 'Marked unavailable'
                    : dayJobs.length
                    ? `${dayJobs.length} job${dayJobs.length > 1 ? 's' : ''}`
                    : 'No jobs booked'}
                </T>
              </View>
              {selected >= today ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busyDay}
                  onPress={toggleOff}
                  style={{
                    height: 38,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: C.borderStrong,
                    backgroundColor: C.white,
                    justifyContent: 'center',
                    opacity: busyDay ? 0.6 : 1,
                  }}
                >
                  <T w={700} size={12} color={C.blue}>
                    {isOff ? 'Make available' : 'Mark unavailable'}
                  </T>
                </Pressable>
              ) : null}
            </View>

            {nextUp ? (
              <NextUpCard
                job={nextUp}
                onPress={() =>
                  navigation.navigate('JobDetail', { taskId: nextUp.id })
                }
              />
            ) : null}

            {rest.map(j => (
              <JobRow
                key={j.id}
                job={j}
                onPress={() =>
                  navigation.navigate('JobDetail', { taskId: j.id })
                }
              />
            ))}

            {!dayJobs.length ? (
              <View
                style={{
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: C.borderStrong,
                  borderRadius: 16,
                  padding: 18,
                  alignItems: 'center',
                }}
              >
                <T size={13} color={C.muted} center>
                  {isOff
                    ? 'You marked this day unavailable. Quotes can’t be sent for it.'
                    : 'Nothing booked. Jobs you’re booked for show up here.'}
                </T>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

type DayProps = {
  selected: string;
  today: string;
  byDay: Map<string, RosterJob[]>;
  off: Set<string>;
  onPick: (d: string) => void;
};

function WeekStrip({
  monday,
  selected,
  today,
  byDay,
  off,
  onPick,
}: DayProps & { monday: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(monday, i));
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {days.map(d => {
        const on = d === selected;
        const n = byDay.get(d)?.length ?? 0;
        const isOff = off.has(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${dayLabel(d)}, ${
              isOff ? 'unavailable' : `${n} job${n === 1 ? '' : 's'}`
            }`}
            onPress={() => onPick(d)}
            style={{
              flex: 1,
              height: 72,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: on
                ? C.blue
                : isOff
                ? C.line
                : 'rgba(255,255,255,0.85)',
              borderWidth: d === today && !on ? 2 : 1,
              borderColor: on ? C.blueDeep : d === today ? C.orange : C.border,
            }}
          >
            <T w={600} size={11} color={on ? C.white : C.muted}>
              {weekdayShort(d)}
            </T>
            <T
              w={800}
              size={18}
              color={on ? C.white : C.ink}
              style={isOff ? { textDecorationLine: 'line-through' } : undefined}
            >
              {dayOfMonth(d)}
            </T>
            <T
              w={700}
              size={10}
              color={on ? C.orangeTint : n ? C.orangeDeep : C.muted}
            >
              {isOff ? 'off' : n ? `${n} job${n > 1 ? 's' : ''}` : '—'}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function MonthGrid({
  first,
  selected,
  today,
  byDay,
  off,
  onPick,
}: DayProps & { first: string }) {
  const lead = weekdayIndex(first);
  const count = dayOfMonth(lastOfMonth(first));
  const cells: (string | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: count }, (_, i) => addDaysYmd(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) =>
    cells.slice(r * 7, r * 7 + 7),
  );

  return (
    <Glass radius={22} style={{ padding: 12, gap: 4 }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((w, i) => (
          <T
            key={i}
            w={700}
            size={11}
            color={C.muted}
            center
            style={{ flex: 1 }}
          >
            {w}
          </T>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {row.map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, height: 46 }} />;
            const on = d === selected;
            const jobs = byDay.get(d) ?? [];
            const isOff = off.has(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${dayLabel(d)}, ${
                  isOff
                    ? 'unavailable'
                    : `${jobs.length} job${jobs.length === 1 ? '' : 's'}`
                }`}
                onPress={() => onPick(d)}
                style={{
                  flex: 1,
                  height: 46,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 30,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on
                      ? C.blue
                      : isOff
                      ? C.line
                      : 'transparent',
                    borderWidth: d === today && !on ? 2 : 0,
                    borderColor: C.orange,
                  }}
                >
                  <T
                    w={on || d === today ? 800 : 600}
                    size={14}
                    color={on ? C.white : isOff ? C.muted : C.ink}
                    style={
                      isOff ? { textDecorationLine: 'line-through' } : undefined
                    }
                  >
                    {dayOfMonth(d)}
                  </T>
                </View>
                <View style={{ flexDirection: 'row', gap: 2, height: 5 }}>
                  {jobs.slice(0, 3).map(j => (
                    <View
                      key={j.id}
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        backgroundColor:
                          j.completionRequested || j.status === 'completed'
                            ? C.orange
                            : C.blue,
                      }}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 14,
          paddingTop: 8,
          marginTop: 4,
          borderTopWidth: 1,
          borderTopColor: C.divider,
        }}
      >
        <Legend color={C.blue} label="Booked" />
        <Legend color={C.orange} label="Done / awaiting sign-off" />
        <Legend color={C.line} label="Unavailable" square />
      </View>
    </Glass>
  );
}

function Legend({
  color,
  label,
  square,
}: {
  color: string;
  label: string;
  square?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View
        style={{
          width: square ? 12 : 7,
          height: 7,
          borderRadius: square ? 2 : 4,
          backgroundColor: color,
        }}
      />
      <T w={600} size={11} color={C.muted}>
        {label}
      </T>
    </View>
  );
}

function NextUpCard({ job, onPress }: { job: RosterJob; onPress: () => void }) {
  const started = Date.parse(job.startsAt) <= Date.now();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Next up: ${job.title}, ${job.timeLabel}`}
      onPress={onPress}
    >
      <View style={[heroBlue, { borderRadius: 22, padding: 16, gap: 10 }]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Pill
            label={
              started
                ? 'Happening now'
                : `Next up · ${untilLabel(job.startsAt)}`
            }
            size={11}
            bg={C.orange}
            color={C.onOrange}
          />
          <T w={700} size={14} color="rgba(255,255,255,0.9)">
            {job.price.label}
          </T>
        </View>
        <View style={{ gap: 3 }}>
          <T w={800} size={19} color={C.white}>
            {job.title}
          </T>
          <T size={14} color="rgba(255,255,255,0.88)">
            {[job.timeLabel, job.suburb].filter(Boolean).join(' · ')}
          </T>
        </View>
        {job.customer ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar
              initials={personInitials(job.customer)}
              image={job.customer.avatar}
              size={32}
              radius={16}
            />
            <T w={600} size={14} color={C.white} style={{ flex: 1 }}>
              {job.customer.displayName}
            </T>
            <Icon name="chevron" size={18} color={C.white} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function JobRow({ job, onPress }: { job: RosterJob; onPress: () => void }) {
  const [time, ampm] = [job.timeLabel.slice(0, -2), job.timeLabel.slice(-2)];
  const status =
    job.status === 'completed'
      ? { label: 'Done', bg: C.orangeTint, fg: C.orangeText }
      : job.completionRequested
      ? { label: 'Awaiting sign-off', bg: C.orangeTint, fg: C.orangeText }
      : { label: 'Booked', bg: C.blueTint, fg: C.blue };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${job.title}, ${job.timeLabel}, ${status.label}`}
      onPress={onPress}
    >
      <Glass
        radius={18}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
        }}
      >
        <View
          style={{
            width: 54,
            borderRightWidth: 1,
            borderRightColor: C.divider,
          }}
        >
          <T w={800} size={15} color={C.blue}>
            {time}
          </T>
          <T w={600} size={11} color={C.muted}>
            {ampm}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T w={700} size={15} numberOfLines={1}>
            {job.title}
          </T>
          <T size={12} color={C.muted} numberOfLines={1}>
            {[job.suburb, job.customer?.displayName, job.price.label]
              .filter(Boolean)
              .join(' · ')}
          </T>
        </View>
        <Pill label={status.label} size={10} bg={status.bg} color={status.fg} />
      </Glass>
    </Pressable>
  );
}
