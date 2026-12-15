import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, View } from 'react-native';
import { C, heroBlue } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Button, FooterBar, Glass, IconButton, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { ReasonSheet } from '../components/ReasonSheet';
import { PhotoViewer } from '../components/PhotoViewer';
import { imageUri } from '../utils/image';
import { ProgressSteps, distanceLabel, personInitials, refreshControl, suburbOf } from '../components/jobs';
import { useApi, useRefreshOnFocus } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { tasksApi } from '../api/services';
import { RootProps } from '../navigation/types';
import { useApp } from '../state/AppState';
import { onPushReceived } from '../native/push';
import { Stars } from './TradieProfileScreen';
import { BookedJobTools } from '../components/BookedJobTools';
import { InvoiceCard } from '../components/InvoiceCard';

export function JobDetailScreen({ navigation, route }: RootProps<'JobDetail'>) {
  const { taskId } = route.params;
  const { config } = useApp();
  const q = useApi(() => tasksApi.get(taskId), [taskId]);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string>();
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineError, setDeclineError] = useState<string>();
  const [busy, setBusy] = useState<'cancel' | 'complete' | 'request' | 'decline' | null>(null);
  const [viewing, setViewing] = useState<string>();
  useRefreshOnFocus(q.refresh);
  // A push about this job (tradie marked it done, customer confirmed…) updates the screen straight away.
  const refreshRef = useRef(q.refresh);
  refreshRef.current = q.refresh;
  useEffect(() => onPushReceived(d => (d.taskId === taskId ? refreshRef.current() : undefined)), [taskId]);

  const t = q.data;
  const role = t?.viewerRole ?? 'poster';
  const isPoster = role === 'poster';
  const isBookedTasker = role === 'booked_tasker';
  const status = t?.status ?? '';
  const open = status === 'open';
  const assigned = status === 'assigned';

  const canCancel = (isPoster && (open || assigned)) || (isBookedTasker && assigned);
  const completionRequested = assigned && !!t?.completion?.requestedAt;
  // The tradie marks the job done; the customer confirms. (Direct "Mark as done" only if the server has no completion requests.)
  const tradieCompletes = !!config.features?.completionRequests;
  const canComplete = isPoster && assigned && (tradieCompletes ? completionRequested : t?.canComplete !== false);
  const canReview = isPoster && !!t?.canReview;
  const canRequestCompletion = isBookedTasker && !!t?.canRequestCompletion;
  const freeUntil = t?.booking?.freeCancellationUntil;
  const lateCancel = assigned && !!freeUntil && Date.now() > Date.parse(freeUntil);

  const doCancel = async (reason: string) => {
    setBusy('cancel');
    setCancelError(undefined);
    try {
      const r = await tasksApi.cancel(taskId, reason || undefined);
      setCancelOpen(false);
      if (isBookedTasker) {
        // The job reopens for other tradies; we no longer have access to it.
        Alert.alert('Booking cancelled', 'The customer has been told and the job has reopened for quotes.');
        navigation.goBack();
      } else if (r.data?.id) q.setData(r.data);
      else q.refresh();
    } catch (e) {
      const fe = e instanceof ApiError ? e.fieldErrors.reason : undefined;
      setCancelError(fe ?? errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const doComplete = () =>
    Alert.alert('Mark this job as done?', 'Only do this once the work is finished.', [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Mark as done',
        onPress: async () => {
          setBusy('complete');
          try {
            const r = await tasksApi.complete(taskId);
            if (r.data?.id) q.setData(r.data);
            else q.refresh();
          } catch (e) {
            Alert.alert('Couldn’t mark as done', errorMessage(e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  const doRequestCompletion = () =>
    Alert.alert('Mark this job as done?', 'We’ll ask the customer to confirm. If they don’t reply, it completes automatically after 3 days.', [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Mark as done',
        onPress: async () => {
          setBusy('request');
          try {
            const r = await tasksApi.requestCompletion(taskId);
            if (r.data?.id) q.setData(r.data);
            else q.refresh();
          } catch (e) {
            Alert.alert('Couldn’t mark as done', errorMessage(e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  const doDecline = async (reason: string) => {
    setBusy('decline');
    setDeclineError(undefined);
    try {
      const r = await tasksApi.declineCompletion(taskId, reason);
      setDeclineOpen(false);
      if (r.data?.id) q.setData(r.data);
      else q.refresh();
    } catch (e) {
      const fe = e instanceof ApiError ? e.fieldErrors.reason : undefined;
      setDeclineError(fe ?? errorMessage(e));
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
          <ErrorState error={q.error} onRetry={q.error instanceof ApiError && q.error.status === 404 ? undefined : q.reload} />
        </View>
      </Screen>
    );

  const booking = t.booking;
  const offers = t.offersCount ?? 0;
  const posterPhone = isBookedTasker ? t.poster?.phone : null;
  // Customers see their own full address; tradies only see the suburb until they're booked (the API enforces this).
  // The booked tradie gets the full address (street + suburb) and can open it in maps.
  const fullAddress = isBookedTasker ? joinAddress(t.streetAddress, t.place?.label) : '';
  const where = isPoster || isBookedTasker ? t.place?.label ?? '' : [suburbOf(t), distanceLabel(t.distanceKm)].filter(Boolean).join(' · ');

  // Chat: the customer ↔ booked tradie, or a quoting tradie ↔ customer (one thread per quote).
  const chatOfferId = config.features?.chat ? (booking && (isPoster || isBookedTasker) ? booking.offerId : role === 'tasker' ? t.myOffer?.id : undefined) : undefined;
  const chatWith = isPoster ? booking?.tasker?.displayName : t.poster?.displayName;
  const whenAuto = t.completion?.autoCompleteAt ? new Date(t.completion.autoCompleteAt).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }) : null;

  const bookingCard = booking ? (
      <Glass radius={22} style={{ gap: 12, padding: 16 }}>
        <T w={800} size={14}>
          {isPoster ? 'Booked tradie' : 'Your booking'}
        </T>
        {isPoster && booking.tasker ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${booking.tasker.displayName}, view profile`}
            disabled={!booking.tasker.userId}
            onPress={() => booking.tasker?.userId && navigation.navigate('TradieProfile', { userId: booking.tasker.userId, name: booking.tasker.displayName })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar initials={personInitials(booking.tasker)} image={booking.tasker?.avatar} size={44} radius={14} verified />
            <View style={{ flex: 1 }}>
              <T w={800} size={15}>
                {booking.tasker.displayName}
              </T>
              {booking.tasker.userId ? (
                <T w={600} size={12} color={C.blue}>
                  View profile & reviews
                </T>
              ) : null}
            </View>
            {booking.price?.label ? (
              <T w={800} size={18} color={C.blue}>
                {booking.price.label}
              </T>
            ) : null}
          </Pressable>
        ) : booking.price?.label ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={14} color={C.muted}>
              Agreed price
            </T>
            <T w={800} size={18} color={C.blue}>
              {booking.price.label}
            </T>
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
  ) : null;

  const footer = isPoster && completionRequested ? (
    <>
      <Button label="Not yet" variant="glass" style={{ flex: 1 }} disabled={!!busy} onPress={() => { setDeclineError(undefined); setDeclineOpen(true); }} />
      <Button label={busy === 'complete' ? 'Saving…' : 'Confirm done'} variant="orange" icon="check" style={{ flex: 1.4 }} disabled={!!busy} onPress={doComplete} />
    </>
  ) : canComplete ? (
    <Button label={busy === 'complete' ? 'Saving…' : 'Mark as done'} variant="orange" icon="check" style={{ flex: 1 }} disabled={!!busy} onPress={doComplete} />
  ) : canReview ? (
    <Button
      label={`Rate ${booking?.tasker?.displayName ?? 'your tradie'}`}
      variant="orange"
      icon="star"
      style={{ flex: 1 }}
      onPress={() => navigation.navigate('RateJob', { taskId, name: booking?.tasker?.displayName })}
    />
  ) : canRequestCompletion ? (
    <Button label={busy === 'request' ? 'Sending…' : 'Mark job as done'} variant="orange" icon="check" style={{ flex: 1 }} disabled={!!busy} onPress={doRequestCompletion} />
  ) : isPoster && open ? (
    <Button
      label={offers ? `View ${offers} quote${offers > 1 ? 's' : ''}` : 'View quotes'}
      icon="arrowRight"
      style={{ flex: 1 }}
      onPress={() => navigation.navigate('Quotes', { taskId })}
    />
  ) : role === 'tasker' && open && (t.canQuote || t.myOffer) ? (
    <Button
      label={t.myOffer ? 'Edit your quote' : 'Send a quote'}
      variant="orange"
      icon="arrowRight"
      style={{ flex: 1 }}
      onPress={() => navigation.navigate('SendQuote', { taskId })}
    />
  ) : null;

  return (
    <Screen bottomInset={!footer}>
      <TopBar title="Job details" titleSize={18} onBack={() => navigation.goBack()} />
      <ScrollView refreshControl={refreshControl(q.refreshing, q.refresh)} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
        <View style={[heroBlue, { gap: 8, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 24 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <T w={800} size={19} color={C.white} style={{ flex: 1 }}>
              {t.title}
            </T>
            {t.badge?.label ? (
              <Pill label={t.badge.label} size={11} bg={t.badge.highlight ? C.orange : 'rgba(255,255,255,0.18)'} color={t.badge.highlight ? C.onOrange : C.white} />
            ) : null}
          </View>
          {!isBookedTasker ? (
            <T size={13} color="rgba(255,255,255,0.9)">
              {[t.category?.name, !isPoster ? t.poster?.displayName : ''].filter(Boolean).join(' · ')}
            </T>
          ) : null}
          {t.budget?.label && !isBookedTasker ? (
            <T w={800} size={22} color={C.white}>
              {t.budget.label}
              <T w={600} size={12} color="rgba(255,255,255,0.8)">
                {'  budget'}
              </T>
            </T>
          ) : null}
        </View>

        {isBookedTasker ? (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <InfoTile icon="calendar" label="When" value={booking?.slot?.label ?? t.schedule?.label ?? 'Flexible'} />
              {t.poster ? (
                <Glass radius={18} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
                  <Avatar initials={personInitials(t.poster)} image={t.poster?.avatar} size={36} radius={12} />
                  <View style={{ flex: 1 }}>
                    <T w={600} size={11} color={C.muted}>
                      Customer
                    </T>
                    <T w={800} size={14} numberOfLines={2}>
                      {t.poster.displayName}
                    </T>
                  </View>
                  {posterPhone ? <IconButton icon="phone" label={`Call ${t.poster.displayName}`} color={C.blue} onPress={() => Linking.openURL(`tel:${posterPhone}`)} /> : null}
                </Glass>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${fullAddress || 'Job location'}, open in maps`}
              disabled={!fullAddress}
              onPress={() => openInMaps(fullAddress)}>
              <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.orangeTint, borderWidth: 1, borderColor: C.orangeBorder, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="pin" size={18} color={C.orangeDeep} />
                </View>
                <View style={{ flex: 1 }}>
                  <T w={600} size={11} color={C.muted}>
                    Where
                  </T>
                  <T w={800} size={14}>
                    {fullAddress || '—'}
                  </T>
                  {fullAddress ? (
                    <T w={700} size={12} color={C.blue}>
                      Open in Maps
                    </T>
                  ) : null}
                </View>
                {fullAddress ? <Icon name="chevron" size={16} color={C.muted} /> : null}
              </Glass>
            </Pressable>
          </>
        ) : (
          <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <InfoTile icon="calendar" label="When" value={t.schedule?.label ?? 'Flexible'} />
            <InfoTile icon="pin" label="Where" value={where || '—'} />
          </View>

          {t.streetAddress ? (
            <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
              <Icon name="home" size={18} color={C.blue} />
              <View style={{ flex: 1 }}>
                <T w={600} size={11} color={C.muted}>
                  Street address{isPoster ? ' · only your booked tradie sees this' : ''}
                </T>
                <T w={700} size={14}>
                  {t.streetAddress}
                </T>
              </View>
            </Glass>
          ) : role === 'tasker' ? (
            <T size={12} color={C.muted}>
              The street address is shared once you’re booked.
            </T>
          ) : null}

          {isBookedTasker && t.poster ? (
            <Glass radius={22} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <Avatar initials={personInitials(t.poster)} image={t.poster?.avatar} size={44} radius={14} />
              <View style={{ flex: 1 }}>
                <T w={600} size={11} color={C.muted}>
                  Customer
                </T>
                <T w={800} size={15}>
                  {t.poster.displayName}
                </T>
              </View>
              {posterPhone ? <IconButton icon="phone" label={`Call ${t.poster.displayName}`} color={C.blue} onPress={() => Linking.openURL(`tel:${posterPhone}`)} /> : null}
            </Glass>
          ) : null}
          </>
        )}

        {booking && isPoster ? bookingCard : null}

        {isBookedTasker && assigned ? (
          <BookedJobTools taskId={taskId} customerName={t.poster?.displayName} onOpenDefaults={() => navigation.navigate('ReminderSettings')} />
        ) : null}

        {completionRequested ? (
          <Glass radius={20} style={{ flexDirection: 'row', gap: 12, padding: 14, borderColor: C.orangeBorder, backgroundColor: '#FFF6EC' }}>
            <Icon name="check" size={20} color={C.orangeDeep} />
            <View style={{ flex: 1, gap: 3 }}>
              <T w={800} size={14}>
                {isPoster ? `${booking?.tasker?.displayName ?? 'Your tradie'} marked this job as done` : 'Waiting for the customer to confirm'}
              </T>
              <T size={13} lh={1.4} color={C.muted}>
                {isPoster
                  ? `Check the work, then confirm. If something’s left, tap “Not yet”.${whenAuto ? ` It completes automatically on ${whenAuto}.` : ''}`
                  : `${t.poster?.displayName ?? 'The customer'} has been asked to confirm.${whenAuto ? ` If they don’t reply, it completes on ${whenAuto}.` : ''}`}
              </T>
            </View>
          </Glass>
        ) : assigned && t.completion?.declineReason ? (
          <Glass radius={20} style={{ gap: 4, padding: 14 }}>
            <T w={800} size={14}>
              {isPoster ? 'You said it’s not done yet' : `${t.poster?.displayName ?? 'The customer'} says it’s not done yet`}
            </T>
            <T size={13} lh={1.4} color={C.muted}>
              “{t.completion.declineReason}”
            </T>
          </Glass>
        ) : isPoster && assigned && tradieCompletes ? (
          <Glass radius={20} style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
            <Icon name="clock" size={20} color={C.blue} />
            <T size={13} lh={1.4} color={C.muted} style={{ flex: 1 }}>
              {booking?.tasker?.displayName ?? 'Your tradie'} marks the job as done when the work is finished. You’ll get a notification to check it and confirm.
            </T>
          </Glass>
        ) : null}

        {t.review ? (
          <Glass radius={20} style={{ gap: 6, padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T w={800} size={14}>
                {isPoster ? 'Your review' : 'Customer’s review'}
              </T>
              <Stars value={t.review.rating} size={15} />
            </View>
            {t.review.comment ? (
              <T size={13} lh={1.4} color={C.muted}>
                “{t.review.comment}”
              </T>
            ) : null}
          </Glass>
        ) : null}

        {status === 'completed' && (isPoster || isBookedTasker) ? <InvoiceCard taskId={taskId} refreshKey={q.refreshing} /> : null}

        {chatOfferId ? (
          <Button
            label={chatWith ? `Message ${chatWith}` : 'Message'}
            icon="chat"
            variant="glass"
            height={48}
            radius={16}
            size={15}
            onPress={() => navigation.navigate('ChatThread', { offerId: chatOfferId, title: chatWith })}
          />
        ) : null}

        {t.progress?.steps?.length ? (
          <Glass radius={22} style={{ gap: 10, padding: 16 }}>
            <T w={800} size={14}>
              Progress
            </T>
            <ProgressSteps progress={t.progress} />
          </Glass>
        ) : null}

        {status === 'cancelled' && t.cancelReason ? (
          <Glass radius={18} style={{ gap: 4, padding: 14 }}>
            <T w={800} size={13}>
              Cancelled
            </T>
            <T size={13} color={C.muted}>
              {t.cancelReason}
            </T>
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

        {booking && isBookedTasker ? bookingCard : null}

        {t.photos?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {t.photos.map((p, i) => (
              <Pressable key={p.id ?? i} accessibilityRole="imagebutton" accessibilityLabel={`Job photo ${i + 1}, open`} onPress={() => setViewing(imageUri(p, 'large'))}>
                <Image
                  source={{ uri: imageUri(p) }}
                  style={{ width: 96, height: 96, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.blueSoft }}
                />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {role === 'tasker' && t.myOffer ? (
          <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
            <Icon name="send" size={18} color={C.blue} />
            <T w={700} size={14} style={{ flex: 1 }}>
              Your quote{t.myOffer.total?.label ? ` · ${t.myOffer.total.label}` : ''}
            </T>
            {t.myOffer.status ? <Pill label={t.myOffer.status} size={11} bg={C.blueSoft} color={C.blue} /> : null}
          </Glass>
        ) : null}

        {canCancel ? (
          <Button
            label={isBookedTasker ? 'Cancel this booking' : 'Cancel job'}
            variant="glass"
            height={46}
            radius={14}
            size={14}
            disabled={!!busy}
            onPress={() => {
              setCancelError(undefined);
              setCancelOpen(true);
            }}
          />
        ) : null}
      </ScrollView>

      {footer ? <FooterBar>{footer}</FooterBar> : null}

      <ReasonSheet
        visible={cancelOpen}
        title={isBookedTasker ? 'Cancel this booking?' : 'Cancel this job?'}
        body={
          isBookedTasker
            ? 'The customer will be told straight away and the job will reopen for other quotes.'
            : lateCancel
              ? 'The free cancellation window has passed. Cancelling this close to the job may affect your account, and your tradie will be told straight away.'
              : assigned
                ? 'Your tradie will be told straight away. Cancelling is free until 24 hrs before the job.'
                : 'Tradies will no longer be able to quote on it.'
        }
        required={isBookedTasker}
        confirmLabel={isBookedTasker ? 'Cancel booking' : 'Cancel job'}
        busy={busy === 'cancel'}
        error={cancelError}
        onConfirm={doCancel}
        onClose={() => setCancelOpen(false)}
      />
      <ReasonSheet
        visible={declineOpen}
        title="Not done yet?"
        body={`Tell ${booking?.tasker?.displayName ?? 'your tradie'} what’s left. The job stays booked and they can mark it done again.`}
        required
        confirmLabel="Send"
        busy={busy === 'decline'}
        error={declineError}
        onConfirm={doDecline}
        onClose={() => setDeclineOpen(false)}
      />
      <PhotoViewer uri={viewing} onClose={() => setViewing(undefined)} />
    </Screen>
  );
}

function joinAddress(street?: string | null, area?: string | null): string {
  const st = street?.trim() ?? '';
  const ar = area?.trim() ?? '';
  if (!st) return ar;
  if (!ar || st.toLowerCase().includes(ar.toLowerCase())) return st;
  return `${st}, ${ar}`;
}

function openInMaps(address: string) {
  if (!address) return;
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() =>
    Alert.alert('Couldn’t open maps', address),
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
