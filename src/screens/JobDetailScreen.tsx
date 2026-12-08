import React, { useState } from 'react';
import { Alert, Image, ScrollView, View } from 'react-native';
import { C, heroBlue } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Button, FooterBar, Glass, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { ProgressSteps, distanceLabel, personInitials, refreshControl, suburbOf } from '../components/jobs';
import { useApi, useRefreshOnFocus } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { tasksApi } from '../api/services';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

const OPEN = ['open', 'OPEN'];
const BOOKED = ['assigned', 'booked', 'ASSIGNED', 'BOOKED', 'in_progress', 'IN_PROGRESS'];

export function JobDetailScreen({ navigation, route }: RootProps<'JobDetail'>) {
  const { taskId } = route.params;
  const { user } = useApp();
  const q = useApi(() => tasksApi.get(taskId), [taskId]);
  const [busy, setBusy] = useState<'cancel' | 'complete' | null>(null);
  useRefreshOnFocus(q.refresh);

  const t = q.data;
  const tasker = user?.activeRole === 'tasker';
  const status = String(t?.status ?? '');
  const isOpen = OPEN.includes(status);
  const isBooked = BOOKED.includes(status) || !!t?.booking;
  const mine = t?.isMine ?? !tasker;
  const canCancel = t?.canCancel ?? (mine && (isOpen || isBooked));
  const canComplete = t?.canComplete ?? (mine && isBooked);

  const doCancel = async () => {
    setBusy('cancel');
    try {
      const r = await tasksApi.cancel(taskId);
      if (r.data?.id) q.setData(r.data);
      else q.refresh();
    } catch (e) {
      Alert.alert('Couldn’t cancel', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const confirmCancel = () => {
    const until = t?.booking?.freeCancellationUntil;
    const late = until ? Date.now() > Date.parse(until) : false;
    Alert.alert(
      'Cancel this job?',
      late
        ? 'The free cancellation window has passed. Cancelling now may affect your account standing, and the tradie will be told straight away.'
        : isBooked
          ? 'Your tradie will be told straight away.'
          : 'Tradies will no longer be able to quote on it.',
      [
        { text: 'Keep job', style: 'cancel' },
        { text: 'Cancel job', style: 'destructive', onPress: doCancel },
      ],
    );
  };

  const doComplete = async () => {
    setBusy('complete');
    try {
      const r = await tasksApi.complete(taskId);
      if (r.data?.id) q.setData(r.data);
      else q.refresh();
    } catch (e) {
      Alert.alert('Couldn’t mark complete', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (q.loading)
    return (
      <Screen>
        <TopBar title="Job" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );

  if (!t)
    return (
      <Screen>
        <TopBar title="Job" onBack={() => navigation.goBack()} />
        <View style={{ padding: 20 }}>
          <ErrorState
            error={q.error}
            onRetry={q.error instanceof ApiError && q.error.status === 404 ? undefined : q.reload}
          />
        </View>
      </Screen>
    );

  const booking = t.booking;
  const offers = t.offersCount ?? 0;
  const showFooter = (mine && isOpen) || (tasker && isOpen && !t.myOffer) || canComplete;

  return (
    <Screen bottomInset={!showFooter}>
      <TopBar title="Job details" titleSize={18} onBack={() => navigation.goBack()} />
      <ScrollView
        refreshControl={refreshControl(q.refreshing, q.refresh)}
        contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
        <View style={[heroBlue, { gap: 8, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 24 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <T w={800} size={19} color={C.white} style={{ flex: 1 }}>
              {t.title}
            </T>
            {t.badge?.label ? <Pill label={t.badge.label} size={11} bg={t.badge.highlight ? C.orange : 'rgba(255,255,255,0.18)'} color={t.badge.highlight ? C.onOrange : C.white} /> : null}
          </View>
          <T size={13} color="rgba(255,255,255,0.9)">
            {[t.category?.name, suburbOf(t), tasker ? distanceLabel(t.distanceKm) : ''].filter(Boolean).join(' · ')}
          </T>
          {t.budget?.label ? (
            <T w={800} size={22} color={C.white}>
              {t.budget.label}
              <T w={600} size={12} color="rgba(255,255,255,0.8)">
                {'  budget'}
              </T>
            </T>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <InfoTile icon="calendar" label="When" value={t.schedule?.label ?? 'Flexible'} />
          <InfoTile icon="pin" label="Where" value={suburbOf(t) || '—'} />
        </View>

        {t.streetAddress ? (
          <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
            <Icon name="home" size={18} color={C.blue} />
            <View style={{ flex: 1 }}>
              <T w={600} size={11} color={C.muted}>
                Street address
              </T>
              <T w={700} size={14}>
                {t.streetAddress}
              </T>
            </View>
          </Glass>
        ) : tasker && !isBooked ? (
          <T size={12} color={C.muted}>
            The street address is shared once you’re booked.
          </T>
        ) : null}

        {booking?.tasker || booking?.slot ? (
          <Glass radius={22} style={{ gap: 12, padding: 16 }}>
            <T w={800} size={14}>
              {tasker ? 'Your booking' : 'Booked tradie'}
            </T>
            {booking.tasker && !tasker ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar initials={personInitials(booking.tasker)} size={44} radius={14} verified />
                <T w={800} size={15} style={{ flex: 1 }}>
                  {booking.tasker.displayName}
                </T>
                {booking.total?.label ? (
                  <T w={800} size={18} color={C.blue}>
                    {booking.total.label}
                  </T>
                ) : null}
              </View>
            ) : null}
            {booking.slot?.label ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="clock" size={16} color={C.orangeDeep} />
                <T w={700} size={13}>
                  {booking.slot.label}
                </T>
              </View>
            ) : null}
          </Glass>
        ) : null}

        {t.progress?.steps?.length ? (
          <Glass radius={22} style={{ gap: 10, padding: 16 }}>
            <T w={800} size={14}>
              Progress
            </T>
            <ProgressSteps progress={t.progress} />
          </Glass>
        ) : null}

        {t.description ? (
          <Glass radius={22} style={{ gap: 8, padding: 16 }}>
            <T w={800} size={14}>
              Details
            </T>
            <T size={14} lh={1.5} color={C.ink}>
              {t.description}
            </T>
          </Glass>
        ) : null}

        {t.photos?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {t.photos.map(p => (
              <Image
                key={p.id}
                source={{ uri: p.thumbUrl ?? p.url }}
                accessibilityLabel="Job photo"
                style={{ width: 96, height: 96, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.blueSoft }}
              />
            ))}
          </ScrollView>
        ) : null}

        {tasker && t.myOffer ? (
          <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
            <Icon name="send" size={18} color={C.blue} />
            <T w={700} size={14} style={{ flex: 1 }}>
              Your quote{t.myOffer.total?.label ? ` · ${t.myOffer.total.label}` : ''}
            </T>
            {t.myOffer.status ? <Pill label={t.myOffer.status} size={11} bg={C.blueSoft} color={C.blue} /> : null}
          </Glass>
        ) : null}

        {canCancel ? (
          <Button label={busy === 'cancel' ? 'Cancelling…' : 'Cancel job'} variant="glass" height={46} radius={14} size={14} disabled={!!busy} onPress={confirmCancel} />
        ) : null}
      </ScrollView>

      {showFooter ? (
        <FooterBar>
          {canComplete ? (
            <Button label={busy === 'complete' ? 'Saving…' : 'Mark as complete'} variant="orange" icon="check" style={{ flex: 1 }} disabled={!!busy} onPress={doComplete} />
          ) : mine && isOpen ? (
            <Button
              label={offers ? `View ${offers} quote${offers > 1 ? 's' : ''}` : 'View quotes'}
              icon="arrowRight"
              style={{ flex: 1 }}
              onPress={() => navigation.navigate('Quotes', { taskId })}
            />
          ) : (
            <Button label="Send a quote" variant="orange" icon="arrowRight" style={{ flex: 1 }} onPress={() => navigation.navigate('SendQuote', { taskId })} />
          )}
        </FooterBar>
      ) : null}
    </Screen>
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
