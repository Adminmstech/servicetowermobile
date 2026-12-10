import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { C, blueShadow, glass, heroBlue } from '../theme';
import { Icon } from '../components/Icon';
import { Avatar, Pill, Screen, Segmented, T, TopBar } from '../components/ui';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { personInitials, refreshControl } from '../components/jobs';
import { useApi, useRefreshOnFocus } from '../api/hooks';
import { tasksApi } from '../api/services';
import type { OfferSummary } from '../api/types';
import { navigationRef } from '../navigation/navigationRef';
import { RootProps } from '../navigation/types';

type Sort = 'best' | 'price' | 'rating';

export function QuotesScreen({ navigation, route }: RootProps<'Quotes'>) {
  const { taskId } = route.params;
  const [sort, setSort] = useState<Sort>('best');
  const q = useApi(() => tasksApi.offers(taskId, sort), [taskId, sort]);
  useRefreshOnFocus(q.refresh);
  const task = q.data?.task;
  const offers = q.data?.offers ?? [];

  const header = (
    <View style={{ gap: 14 }}>
      {task ? (
        <View style={[heroBlue, { gap: 8, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 24 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T w={800} size={17} color={C.white} style={{ flex: 1 }} numberOfLines={1}>
              {task.title}
            </T>
            {task.live !== false && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.orange }} />
                <T w={800} size={11} color={C.white}>
                  LIVE
                </T>
              </View>
            )}
          </View>
          <T size={13} color="rgba(255,255,255,0.9)">
            {task.summary ?? (task.budget?.label ? `Budget ${task.budget.label}` : '')}
          </T>
          <T w={700} size={13} color={C.white}>
            {offers.length ? `${offers.length} quote${offers.length > 1 ? 's' : ''} so far · more may arrive` : 'Waiting for quotes'}
          </T>
        </View>
      ) : null}
      <Segmented<Sort>
        value={sort}
        onChange={setSort}
        height={38}
        options={[
          { id: 'best', label: 'Best match' },
          { id: 'price', label: 'Cheapest' },
          { id: 'rating', label: 'Top rated' },
        ]}
      />
    </View>
  );

  return (
    <Screen>
      <TopBar title="Your quotes" titleSize={18} onBack={() => navigation.goBack()} />
      {q.loading && !q.data ? (
        <LoadingState label="Loading quotes…" />
      ) : q.error && !q.data ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={o => o.id}
          ListHeaderComponent={header}
          refreshControl={refreshControl(q.refreshing, q.refresh)}
          contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState
              icon="clock"
              title="No quotes yet"
              body="Local tradies have been told about your job. Most quotes arrive within a few hours – pull down to check."
            />
          }
          renderItem={({ item }) => <QuoteCard q={item} onView={() => navigation.navigate('Booking', { offerId: item.id, taskId })} />}
        />
      )}
    </Screen>
  );
}

function QuoteCard({ q, onView }: { q: OfferSummary; onView: () => void }) {
  const best = !!q.isBestMatch;
  const t = q.tasker;
  const rating = typeof t.ratingAvg === 'number' ? `${t.ratingAvg.toFixed(1)} (${t.ratingCount ?? 0})` : 'New';
  return (
    <View
      style={[
        glass,
        { gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, marginTop: best ? 6 : 0 },
        best && { borderWidth: 1.5, borderColor: C.orange, boxShadow: '0 12px 30px rgba(245,138,31,0.18), inset 0 1px 0 rgba(255,255,255,0.95)' },
      ]}>
      {best && (
        <View style={{ position: 'absolute', top: -11, left: 16, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.orange, borderWidth: 1, borderColor: '#D9740F' }}>
          <Icon name="star" filled size={11} color={C.onOrange} />
          <T w={800} size={10} ls={0.06} color={C.onOrange}>
            BEST MATCH
          </T>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t.displayName}, view profile and reviews`}
        disabled={!t.userId}
        onPress={() => t.userId && navigationRef.navigate('TradieProfile', { userId: t.userId, name: t.displayName })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={personInitials(t)} image={t.avatar} size={46} radius={16} verified={!!t.badge} />
        <View style={{ flex: 1, gap: 3 }}>
          <T w={800} size={15}>
            {t.displayName}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="star" filled size={13} color={C.orange} />
            <T w={600} size={12} color={C.muted} numberOfLines={1}>
              {[rating, t.badge?.label].filter(Boolean).join(' · ')}
            </T>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T w={800} size={22} ls={-0.02} color={C.blue}>
            {q.total.label}
          </T>
          {q.gstIncluded ? (
            <T w={700} size={10} color={C.muted}>
              incl. GST
            </T>
          ) : null}
        </View>
      </Pressable>
      <View style={{ height: 1, backgroundColor: C.divider }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {q.slot?.label ? <Pill label={q.slot.label} bg={C.blueSoft} color={C.blue} size={11} w={700} /> : null}
        {typeof t.yearsExperience === 'number' ? <Pill label={`${t.yearsExperience} yrs exp.`} bg={C.blueSoft} color={C.blue} size={11} w={700} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View quote from ${t.displayName}`}
          onPress={onView}
          style={({ pressed }) => [
            blueShadow,
            { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.blue },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}>
          <T w={700} size={12} color={C.white}>
            View
          </T>
          <Icon name="chevron" size={14} strokeWidth={2.4} color={C.white} />
        </Pressable>
      </View>
    </View>
  );
}
