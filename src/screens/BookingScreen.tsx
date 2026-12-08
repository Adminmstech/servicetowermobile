import React, { useRef, useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { C, glass } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Button, FooterBar, Glass, Screen, T, TopBar } from '../components/ui';
import { SlideToConfirm } from '../components/SlideToConfirm';
import { ErrorState, FieldError, LoadingState } from '../components/states';
import { personInitials } from '../components/jobs';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { offersApi } from '../api/services';
import type { AcceptResponse } from '../api/types';
import { useApp } from '../state/AppState';
import { uuid } from '../utils/uuid';
import { RootProps } from '../navigation/types';

/** Google Calendar "add event" link – works on any Android phone with a browser or the Calendar app. */
function calendarUrl(c: NonNullable<AcceptResponse['calendar']>) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const qs = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(c.title)}`,
    `dates=${stamp(c.startsAt)}/${stamp(c.endsAt)}`,
    c.location ? `location=${encodeURIComponent(c.location)}` : '',
  ]
    .filter(Boolean)
    .join('&');
  return `https://calendar.google.com/calendar/render?${qs}`;
}

export function BookingScreen({ navigation, route }: RootProps<'Booking'>) {
  const { offerId, taskId } = route.params;
  const { user } = useApp();
  const q = useApi(() => offersApi.get(offerId), [offerId]);
  const [booking, setBooking] = useState(false);
  const [done, setDone] = useState<AcceptResponse | null>(null);
  const [error, setError] = useState<string>();
  // One key per attempt to book this quote; reused on retry so a timed-out request can't double-book.
  const idemKey = useRef(uuid());

  const accept = async () => {
    setBooking(true);
    setError(undefined);
    try {
      const r = await offersApi.accept(offerId, idemKey.current);
      setDone(r.data);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'OFFER_NOT_PENDING') {
        Alert.alert('Quote no longer available', e.message, [{ text: 'OK', onPress: () => navigation.goBack() }]);
      } else if (e instanceof ApiError && e.code === 'TASK_NOT_OPEN') {
        Alert.alert('Job already booked', e.message, [
          { text: 'View job', onPress: () => (taskId ? navigation.replace('JobDetail', { taskId }) : navigation.goBack()) },
        ]);
      } else setError(errorMessage(e));
      return false;
    } finally {
      setBooking(false);
    }
  };

  if (done) {
    const job = done.job;
    const slot = job?.booking?.slot?.label ?? q.data?.slot?.label;
    const total = job?.booking?.total?.label ?? q.data?.total.label;
    const who = q.data?.tasker.displayName ?? 'Your tradie';
    return (
      <Screen bottomInset={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24 }}>
          <View style={[glass, { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' }]}>
            <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.orange, borderWidth: 1, borderColor: '#D9740F', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 28px rgba(245,138,31,0.45)' }}>
              <Icon name="check" size={40} strokeWidth={2.6} color={C.onOrange} />
            </View>
          </View>
          <T w={800} size={28} ls={-0.02} center accessibilityRole="header">
            You’re booked{user?.firstName ? `, ${user.firstName}` : ''}!
          </T>
          <T size={15} lh={1.5} color={C.muted} center>
            {who} is booked{job?.title ? ` for “${job.title}”` : ''}
            {slot ? (
              <>
                {' '}
                –{' '}
                <T w={700} size={15}>
                  {slot}
                </T>
              </>
            ) : null}
            .{done.confirmationSentTo ? ` Confirmation sent to ${done.confirmationSentTo}.` : ''}
          </T>
          {total ? (
            <Glass radius={18} style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16 }}>
              <T size={14} color={C.muted}>
                Agreed price
              </T>
              <T w={800} size={18} color={C.blue}>
                {total}
              </T>
            </Glass>
          ) : null}
        </View>
        <FooterBar style={{ backgroundColor: 'transparent', borderTopWidth: 0, boxShadow: 'none' }}>
          {done.calendar ? (
            <Button
              label="Add to calendar"
              variant="glass"
              size={15}
              style={{ flex: 1 }}
              onPress={() => Linking.openURL(calendarUrl(done.calendar!)).catch(() => Alert.alert('Couldn’t open your calendar'))}
            />
          ) : null}
          <Button
            label="My jobs"
            size={15}
            style={{ flex: 1 }}
            onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen: 'Jobs' } }] })}
          />
        </FooterBar>
      </Screen>
    );
  }

  if (q.loading)
    return (
      <Screen>
        <TopBar title="Quote details" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  const o = q.data;
  if (!o)
    return (
      <Screen>
        <TopBar title="Quote details" onBack={() => navigation.goBack()} />
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      </Screen>
    );

  const t = o.tasker;
  const canAccept = o.canAccept ?? (o.status ? o.status === 'pending' : true);
  // Chat isn't available yet, so there's deliberately no message button here.
  return (
    <Screen bottomInset={false}>
      <TopBar title="Quote details" titleSize={18} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>
        <Glass radius={24} style={{ gap: 14, padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar initials={personInitials(t)} size={62} radius={20} verified={!!t.badge} />
            <View style={{ flex: 1, gap: 3 }}>
              <T w={800} size={18}>
                {t.displayName}
              </T>
              {t.headline || t.badge?.label ? (
                <T w={600} size={13} color={C.muted}>
                  {t.headline ?? t.badge?.label}
                </T>
              ) : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(10,77,140,0.06)', borderWidth: 1, borderColor: C.border }}>
            <Stat value={typeof t.ratingAvg === 'number' ? `${t.ratingAvg.toFixed(1)} ★` : 'New'} label={`${t.ratingCount ?? 0} reviews`} />
            <Stat value={String(t.completedTasks ?? 0)} label="jobs done" divider />
            <Stat value={typeof t.yearsExperience === 'number' ? `${t.yearsExperience} yrs` : '—'} label="experience" />
          </View>
        </Glass>

        <Glass radius={24} style={{ gap: 10, padding: 16 }}>
          <T w={800} size={14}>
            Quote breakdown
          </T>
          {(o.items ?? []).map((l, i) => (
            <View key={`${l.label}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <T size={14} color={C.muted} style={{ flex: 1 }}>
                {l.label}
              </T>
              <T w={700} size={14}>
                {l.amount.label}
              </T>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: 'rgba(10,77,140,0.12)' }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <T w={800} size={15}>
                Total
              </T>
              {o.gstLabel ? (
                <T size={11} color={C.muted}>
                  {o.gstLabel}
                </T>
              ) : null}
            </View>
            <T w={800} size={28} ls={-0.02} color={C.blue}>
              {o.total.label}
            </T>
          </View>
        </Glass>

        {o.message ? (
          <Glass radius={20} style={{ gap: 6, padding: 14 }}>
            <T w={800} size={13}>
              Note from {t.displayName}
            </T>
            <T size={14} lh={1.5}>
              {o.message}
            </T>
          </Glass>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <InfoTile icon="calendar" label="Date" value={o.slot?.dayLabel ?? o.slot?.label ?? '—'} />
          <InfoTile icon="clock" label="Arrival" value={o.slot?.timeLabel ?? '—'} />
        </View>
        <FieldError message={error} />
      </ScrollView>
      <FooterBar style={{ flexDirection: 'column', gap: 8, paddingTop: 14 }}>
        {canAccept ? (
          <SlideToConfirm label={booking ? 'Booking…' : `Slide to book · ${o.total.label}`} busy={booking} onConfirm={accept} />
        ) : (
          <Button label="This quote is no longer open" variant="soft" disabled />
        )}
        {o.policy?.note ? (
          <T w={600} size={12} color={C.muted} center>
            {o.policy.note}
          </T>
        ) : null}
      </FooterBar>
    </Screen>
  );
}

function Stat({ value, label, divider }: { value: string; label: string; divider?: boolean }) {
  return (
    <View style={[{ flex: 1, alignItems: 'center', gap: 2 }, divider && { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(10,77,140,0.12)' }]}>
      <T w={800} size={17} color={C.blue}>
        {value}
      </T>
      <T w={600} size={11} color={C.muted}>
        {label}
      </T>
    </View>
  );
}

function InfoTile({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Glass radius={18} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.orangeTint, borderWidth: 1, borderColor: C.orangeBorder, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={C.orangeDeep} />
      </View>
      <View style={{ flex: 1 }}>
        <T w={600} size={11} color={C.muted}>
          {label}
        </T>
        <T w={800} size={14} numberOfLines={2}>
          {value}
        </T>
      </View>
    </Glass>
  );
}
