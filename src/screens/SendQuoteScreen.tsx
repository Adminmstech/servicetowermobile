import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { C, F, glass, heroBlue, selectedBlue } from '../theme';
import { Icon } from '../components/Icon';
import { Avatar, Button, FooterBar, Glass, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, FieldError, LoadingState } from '../components/states';
import { distanceLabel, personInitials, suburbOf } from '../components/jobs';
import { KeyboardView } from '../components/KeyboardView';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { offersApi, taskerApi, tasksApi } from '../api/services';
import type { OfferDetail } from '../api/types';
import { centsPreview, toCents, upcomingDays } from '../utils/format';
import { RootProps } from '../navigation/types';
import { useApp } from '../state/AppState';

type Item = { label: string; amount: string };

const TIMES = [
  { id: '07:00', label: '7am' },
  { id: '09:00', label: '9am' },
  { id: '12:00', label: '12pm' },
  { id: '15:00', label: '3pm' },
  { id: '17:00', label: '5pm' },
];
const MAX_ITEMS = 6;

export function SendQuoteScreen({ navigation, route }: RootProps<'SendQuote'>) {
  const { offerPush } = useApp();
  const { taskId } = route.params;
  const days = useMemo(() => upcomingDays(10, 0), []);
  const task = useApi(() => tasksApi.get(taskId), [taskId]);
  const profile = useApi(() => taskerApi.profile(), []);
  const gstRegistered = !!profile.data?.gstRegistered;

  const [items, setItems] = useState<Item[]>([{ label: 'Labour', amount: '' }]);
  const [date, setDate] = useState(days[1].iso);
  const [time, setTime] = useState(TIMES[1].id);
  const [message, setMessage] = useState('');
  const [existingId, setExistingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<OfferDetail | null>(null);
  const [undoing, setUndoing] = useState(false);
  const prefilled = useRef(false);

  // Already quoted? Load it so this screen edits it (PATCH) instead of sending a duplicate.
  const myOfferId = task.data?.myOffer?.id;
  useEffect(() => {
    if (!myOfferId || prefilled.current) return;
    prefilled.current = true;
    setExistingId(myOfferId);
    offersApi.get(myOfferId).then(
      r => {
        const o = r.data;
        if (o?.items?.length) setItems(o.items.map(i => ({ label: i.label, amount: String(i.amount.amountCents / 100) })));
        if (o?.slot?.date) setDate(o.slot.date);
        if (o?.slot?.time) setTime(o.slot.time);
        if (o?.message) setMessage(o.message);
      },
      () => {},
    );
  }, [myOfferId]);

  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => navigation.goBack(), 6000);
    return () => clearTimeout(t);
  }, [sent, navigation]);

  const totalCents = items.reduce((a, i) => a + toCents(i.amount), 0);

  const update = (i: number, patch: Partial<Item>) => {
    setItems(prev => prev.map((it, j) => (j === i ? { ...it, ...patch } : it)));
    setErrors({});
    setFormError(undefined);
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    items.forEach((it, i) => {
      if (it.label.trim().length < 2) e[`items.${i}.label`] = 'Describe this line (2–60 characters).';
      if (!it.amount.trim()) e[`items.${i}.amountCents`] = 'Enter an amount.';
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    if (totalCents < 1000 || totalCents > 10000000) return setFormError('Your quote total must be between $10 and $100,000.');

    const body = {
      items: items.map(i => ({ label: i.label.trim(), amountCents: toCents(i.amount) })),
      proposedDate: date,
      proposedTime: time,
      message: message.trim() || null,
    };
    setSending(true);
    setFormError(undefined);
    try {
      const r = existingId ? await offersApi.update(existingId, body) : await tasksApi.sendOffer(taskId, body);
      setExistingId(r.data?.id ?? existingId);
      setSent(r.data);
      if (!existingId) offerPush();
    } catch (err) {
      if (!(err instanceof ApiError)) return setFormError(errorMessage(err));
      const d = (err.details ?? {}) as { missing?: string[]; offerId?: string };
      switch (err.code) {
        case 'QUOTE_LIMIT_REACHED':
          Alert.alert('Monthly quote limit reached', err.message, [
            { text: 'Not now', style: 'cancel' },
            { text: 'See plans', onPress: () => navigation.navigate('Plan') },
          ]);
          return;
        case 'TASKER_PROFILE_INCOMPLETE':
          navigation.navigate('TaskerProfile', { missing: Array.isArray(d.missing) ? d.missing : undefined });
          return;
        case 'OFFER_ALREADY_EXISTS': {
          // Find their existing quote on this job and update it instead.
          const id = d.offerId ?? myOfferId ?? (await tasksApi.get(taskId).then(x => x.data.myOffer?.id, () => undefined));
          if (id) {
            setExistingId(id);
            try {
              const u = await offersApi.update(id, body);
              setSent(u.data);
            } catch (e2) {
              setFormError(errorMessage(e2));
            }
          } else setFormError(err.message);
          return;
        }
        case 'VALIDATION_FAILED':
        case 'CONTACT_INFO_NOT_ALLOWED': {
          const fe = err.fieldErrors;
          if (Object.keys(fe).length) setErrors(fe);
          else setFormError(err.message);
          return;
        }
        default:
          setFormError(err.message);
      }
    } finally {
      setSending(false);
    }
  };

  const undo = async () => {
    const id = sent?.id ?? existingId;
    if (!id) return;
    setUndoing(true);
    try {
      await offersApi.withdraw(id);
      setSent(null);
      setExistingId(null);
    } catch (e) {
      setFormError(errorMessage(e));
      setSent(null);
    } finally {
      setUndoing(false);
    }
  };

  if (task.loading)
    return (
      <Screen>
        <TopBar title="Send a quote" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  const t = task.data;
  if (!t)
    return (
      <Screen>
        <TopBar title="Send a quote" onBack={() => navigation.goBack()} />
        <View style={{ padding: 20 }}>
          <ErrorState error={task.error} onRetry={task.reload} />
        </View>
      </Screen>
    );

  const where = [suburbOf(t), distanceLabel(t.distanceKm)].filter(Boolean).join(' · ');

  return (
    <Screen bottomInset={false}>
      <KeyboardView>
        <TopBar
          title={existingId ? 'Edit your quote' : 'Send a quote'}
          titleSize={18}
          onBack={() => navigation.goBack()}
          right={<Pill label="TRADIE MODE" bg={C.orange} color={C.onOrange} size={11} />}
        />
        <ScrollView contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
          <View style={[heroBlue, { gap: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar initials={personInitials(t.poster)} image={t.poster?.avatar} size={38} radius={13} bg="rgba(255,255,255,0.18)" />
              <View style={{ flex: 1, gap: 1 }}>
                <T w={800} size={15} color={C.white}>
                  {t.title}
                </T>
                <T size={12} color="rgba(255,255,255,0.88)">
                  {[t.poster?.displayName, where].filter(Boolean).join(' · ')}
                </T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[t.category?.name, t.schedule?.label].filter(Boolean).map(x => (
                <Pill key={x} label={x as string} bg="rgba(255,255,255,0.16)" border="rgba(255,255,255,0.28)" color={C.white} size={11} w={700} />
              ))}
              {t.budget?.label ? <Pill label={`Budget ${t.budget.label}`} bg={C.orange} color={C.onOrange} size={11} w={700} /> : null}
            </View>
          </View>

          <Glass style={{ gap: 8, paddingVertical: 14, paddingHorizontal: 16 }}>
            <T w={800} size={14}>
              Your quotation {gstRegistered ? <T size={14} color={C.muted}>(incl. GST)</T> : null}
            </T>
            {items.map((it, i) => (
              <View key={i} style={{ gap: 2, paddingVertical: 4, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: C.divider }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TextInput
                    accessibilityLabel={`Line item ${i + 1} description`}
                    placeholder="e.g. Parts"
                    placeholderTextColor={C.placeholder}
                    value={it.label}
                    maxLength={60}
                    onChangeText={v => update(i, { label: v })}
                    style={{ flex: 1, padding: 0, fontFamily: F[600], fontSize: 13, color: C.ink }}
                  />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, width: 104, height: 38, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.white }}>
                    <T w={700} size={14} color={C.muted}>
                      $
                    </T>
                    <TextInput
                      accessibilityLabel={`${it.label || 'Line'} amount in dollars`}
                      value={it.amount}
                      placeholder="0"
                      placeholderTextColor={C.placeholder}
                      onChangeText={v => update(i, { amount: v })}
                      keyboardType="decimal-pad"
                      style={{ flex: 1, padding: 0, textAlign: 'right', fontFamily: F[700], fontSize: 15, color: C.ink }}
                    />
                  </View>
                  {items.length > 1 && (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove line ${i + 1}`} hitSlop={8} onPress={() => setItems(prev => prev.filter((_, j) => j !== i))}>
                      <Icon name="close" size={16} color={C.muted} />
                    </Pressable>
                  )}
                </View>
                <FieldError message={errors[`items.${i}.label`] ?? errors[`items.${i}.amountCents`]} />
              </View>
            ))}
            <FieldError message={errors.items} />
            {items.length < MAX_ITEMS && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setItems(prev => [...prev, { label: '', amount: '' }])}
                style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 4 }}>
                <Icon name="plus" size={15} strokeWidth={2.6} color={C.blue} />
                <T w={800} size={13} color={C.blue}>
                  Add line item
                </T>
              </Pressable>
            )}
            <View style={{ height: 1, backgroundColor: 'rgba(10,77,140,0.12)' }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View>
                <T w={800} size={14}>
                  Total
                </T>
                {gstRegistered ? (
                  <T size={11} color={C.muted}>
                    Includes GST of {centsPreview(Math.round(totalCents / 11))}
                  </T>
                ) : null}
              </View>
              <T w={800} size={26} ls={-0.02} color={C.blue}>
                {centsPreview(totalCents)}
              </T>
            </View>
          </Glass>

          <View style={{ gap: 8 }}>
            <T w={800} size={14}>
              When can you come?
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {days.map(d => (
                <Chip key={d.iso} on={d.iso === date} top={d.dow} bottom={`${d.num} ${d.mon}`} onPress={() => setDate(d.iso)} />
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {TIMES.map(x => (
                <Chip key={x.id} on={x.id === time} top={x.label} onPress={() => setTime(x.id)} flex />
              ))}
            </View>
            <FieldError message={errors.proposedDate ?? errors.proposedTime} />
          </View>

          <View style={{ gap: 6 }}>
            <T w={800} size={14}>
              Message (optional)
            </T>
            <TextInput
              accessibilityLabel="Message to the customer"
              placeholder="Anything the customer should know"
              placeholderTextColor={C.placeholder}
              value={message}
              onChangeText={v => {
                setMessage(v);
                setErrors(e => ({ ...e, message: '' }));
              }}
              multiline
              maxLength={1000}
              style={[glass, { minHeight: 80, padding: 14, borderRadius: 16, textAlignVertical: 'top', fontFamily: F[500], fontSize: 14, color: C.ink }]}
            />
            <FieldError message={errors.message} />
            <T size={11} color={C.muted}>
              Don’t include phone numbers, emails or links – contact details are shared after booking.
            </T>
          </View>
          <FieldError message={formError} />
        </ScrollView>
        <FooterBar>
          <Button
            label={sending ? 'Sending…' : `${existingId ? 'Update quote' : 'Send quote'} · ${centsPreview(totalCents)}`}
            iconLeft="send"
            disabled={sending || !!sent}
            style={{ flex: 1, height: 56 }}
            onPress={submit}
          />
        </FooterBar>
      </KeyboardView>

      {sent && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[glass, { position: 'absolute', left: 14, right: 14, top: 70, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0 16px 40px rgba(14,27,42,0.18)' }]}>
          <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={18} strokeWidth={2.8} color={C.onOrange} />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <T w={800} size={14}>
              Quote sent{t.poster?.displayName ? ` to ${t.poster.displayName}` : ''}
            </T>
            <T size={12} color={C.muted}>
              {sent.total?.label ? `${sent.total.label} · ` : ''}we’ll let you know when they reply.
            </T>
          </View>
          <Pressable accessibilityRole="button" disabled={undoing} onPress={undo} style={{ height: 36, justifyContent: 'center', paddingHorizontal: 10 }}>
            <T w={800} size={13} color={C.blue}>
              {undoing ? '…' : 'Undo'}
            </T>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

function Chip({ on, top, bottom, onPress, flex }: { on: boolean; top: string; bottom?: string; onPress: () => void; flex?: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [
        on ? selectedBlue : glass,
        { alignItems: 'center', gap: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, minWidth: 58 },
        flex && { flex: 1, paddingHorizontal: 4, minWidth: 0 },
        pressed && { transform: [{ scale: 0.95 }] },
      ]}>
      <T w={800} size={12} color={on ? C.white : C.ink}>
        {top}
      </T>
      {bottom ? (
        <T w={600} size={11} color={on ? 'rgba(255,255,255,0.85)' : C.muted}>
          {bottom}
        </T>
      ) : null}
    </Pressable>
  );
}
