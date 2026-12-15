import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, View } from 'react-native';
import { C, heroBlue } from '../theme';
import { Icon } from '../components/Icon';
import { Button, Glass, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { refreshControl } from '../components/jobs';
import { useApi } from '../api/hooks';
import { errorMessage } from '../api/client';
import { billingApi } from '../api/services';
import type { MySubscription, PlanId, PlanInfo } from '../api/types';
import { RootProps } from '../navigation/types';

const RANK: Record<PlanId, number> = { free: 0, pro: 1, business: 2 };
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
const ymdLabel = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });

/** Tradie plan: what they're on, quotes used this month, and upgrading through Stripe Checkout. */
export function PlanScreen({ navigation }: RootProps<'Plan'>) {
  const q = useApi(() => billingApi.subscription(), []);
  const [busy, setBusy] = useState<PlanId | 'portal' | null>(null);
  const awaitingBrowser = useRef(false);
  const refresh = useRef(q.refresh);
  refresh.current = q.refresh;

  // Coming back from Stripe in the browser: refresh (the webhook usually lands within seconds).
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && awaitingBrowser.current) {
        awaitingBrowser.current = false;
        refresh.current();
        setTimeout(() => refresh.current(), 4000);
      }
    });
    return () => sub.remove();
  }, []);

  const openUrl = async (url: string) => {
    awaitingBrowser.current = true;
    await Linking.openURL(url);
  };

  const choose = async (plan: PlanInfo, current: MySubscription) => {
    const downgradeToFree = plan.id === 'free';
    const switching = current.source === 'stripe' && !downgradeToFree;
    const go = async () => {
      setBusy(plan.id);
      try {
        const r = await billingApi.choosePlan(plan.id);
        if (r.data.url) await openUrl(r.data.url);
        else {
          q.setData(r.data.subscription);
          Alert.alert(
            downgradeToFree ? 'Plan cancelled' : `You’re on ${plan.name}`,
            downgradeToFree ? 'You keep your current plan until the end of this billing period, then move to Free.' : 'The change is prorated on your next bill.',
          );
        }
      } catch (e) {
        Alert.alert('Couldn’t change your plan', errorMessage(e));
      } finally {
        setBusy(null);
      }
    };
    if (downgradeToFree) {
      Alert.alert('Cancel your plan?', `You keep ${current.plan.name} until the end of this billing period. After that you get ${plan.quotesPerMonth} quotes a month and ${plan.commissionPct}% commission.`, [
        { text: 'Keep my plan', style: 'cancel' },
        { text: 'Cancel plan', style: 'destructive', onPress: go },
      ]);
    } else if (switching) {
      Alert.alert(`Switch to ${plan.name}?`, `${plan.price}. The difference is prorated on your next bill.`, [
        { text: 'Not now', style: 'cancel' },
        { text: 'Switch', onPress: go },
      ]);
    } else go();
  };

  const manage = async () => {
    setBusy('portal');
    try {
      const r = await billingApi.portal();
      await openUrl(r.data.url);
    } catch (e) {
      Alert.alert('Couldn’t open billing', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const s = q.data;
  return (
    <Screen>
      <TopBar title="Your plan" titleSize={18} onBack={() => navigation.goBack()} />
      {q.loading && !s ? (
        <LoadingState />
      ) : q.error && !s ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : s ? (
        <ScrollView refreshControl={refreshControl(q.refreshing, q.refresh)} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}>
          <View style={[heroBlue, { gap: 10, padding: 18, borderRadius: 24 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T w={800} size={22} color={C.white} style={{ flex: 1 }}>
                {s.plan.name}
              </T>
              <Pill label={s.plan.price} size={12} bg="rgba(255,255,255,0.18)" color={C.white} border="none" />
            </View>
            <T size={13} color="rgba(255,255,255,0.9)">
              {s.source === 'grant'
                ? `Given to you by TradeMate until ${s.endsAt ? dayLabel(s.endsAt) : '—'}`
                : s.source === 'stripe'
                  ? s.cancelAtPeriodEnd
                    ? `Ends ${s.endsAt ? dayLabel(s.endsAt) : 'at the end of this period'}, then Free`
                    : `Renews ${s.renewsAt ? dayLabel(s.renewsAt) : 'monthly'}`
                  : 'Upgrade any time for unlimited quotes and lower commission'}
            </T>
            <QuotaBar used={s.quotes.used} limit={s.quotes.limit} resetsOn={s.quotes.resetsOn} />
            <T size={12} color="rgba(255,255,255,0.85)">
              {s.plan.commissionPct}% commission on booked jobs
            </T>
          </View>

          {s.paymentIssue ? (
            <Glass radius={18} style={{ flexDirection: 'row', gap: 10, padding: 14, borderColor: C.orangeBorder, backgroundColor: '#FFF6EC' }}>
              <Icon name="info" size={20} color={C.orangeDeep} />
              <View style={{ flex: 1, gap: 6 }}>
                <T w={800} size={14}>
                  Your last payment didn’t go through
                </T>
                <T size={13} lh={1.4} color={C.muted}>
                  Update your card{s.paymentIssue.graceUntil ? ` by ${dayLabel(s.paymentIssue.graceUntil)}` : ''} to keep {s.plan.name}.
                </T>
                <Button label={busy === 'portal' ? 'Opening…' : 'Update card'} variant="orange" height={42} radius={14} size={14} disabled={!!busy} onPress={manage} />
              </View>
            </Glass>
          ) : null}

          {!s.billingAvailable ? (
            <T size={13} color={C.muted}>
              Paid plans aren’t available right now. Please try again later.
            </T>
          ) : null}

          {s.plans.map(p => {
            const current = p.id === s.plan.id;
            const label =
              p.id === 'free'
                ? s.source === 'stripe' && !s.cancelAtPeriodEnd
                  ? 'Cancel and go Free'
                  : null
                : current
                  ? s.source === 'stripe' && s.cancelAtPeriodEnd
                    ? `Keep ${p.name}`
                    : null
                  : `${RANK[p.id] > RANK[s.plan.id] ? 'Upgrade' : 'Switch'} to ${p.name}`;
            return (
              <Glass key={p.id} radius={22} style={{ gap: 10, padding: 16, borderColor: current ? C.blue : undefined, borderWidth: current ? 1.5 : undefined }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T w={800} size={17} style={{ flex: 1 }}>
                    {p.name}
                  </T>
                  {current ? <Pill label="Current plan" size={11} bg={C.blueSoft} color={C.blue} /> : null}
                  <T w={800} size={16} color={C.blue}>
                    {p.price}
                  </T>
                </View>
                {p.features.map(f => (
                  <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="check" size={16} color={C.blue} />
                    <T size={14}>{f}</T>
                  </View>
                ))}
                {label && s.billingAvailable ? (
                  <Button
                    label={busy === p.id ? 'Opening…' : label}
                    variant={p.id === 'free' ? 'glass' : 'orange'}
                    height={46}
                    radius={14}
                    size={15}
                    disabled={!!busy || (s.source === 'grant' && p.id !== 'free' && RANK[p.id] <= RANK[s.plan.id])}
                    onPress={() => choose(p, s)}
                  />
                ) : null}
              </Glass>
            );
          })}

          {s.canManageBilling ? (
            <Button label={busy === 'portal' ? 'Opening…' : 'Manage billing and receipts'} variant="glass" iconLeft="receipt" height={48} radius={16} size={15} disabled={!!busy} onPress={manage} />
          ) : null}
          <T size={12} lh={1.5} color={C.muted}>
            Prices are in AUD and include GST. Payments are handled securely by Stripe in your browser; TradeMate never sees your card details. Cancel any time and keep your plan until the end of the billing period.
          </T>
        </ScrollView>
      ) : null}
    </Screen>
  );
}

function QuotaBar({ used, limit, resetsOn }: { used: number; limit: number | null; resetsOn: string }) {
  if (limit === null) {
    return (
      <T w={700} size={13} color={C.white}>
        Unlimited quotes · {used} sent this month
      </T>
    );
  }
  const pct = Math.min(1, used / Math.max(1, limit));
  return (
    <View style={{ gap: 6 }}>
      <T w={700} size={13} color={C.white}>
        {used} of {limit} quotes used · resets {ymdLabel(resetsOn)}
      </T>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: used >= limit ? C.orange : C.white }} />
      </View>
    </View>
  );
}
