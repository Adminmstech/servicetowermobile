import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { C, F, glass, selectedBlue } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Avatar, Glass, IconTile, Pill, PressCard, Screen, SectionHeader, T } from '../components/ui';
import { categoryIcon, ErrorState, LoadingState } from '../components/states';
import { api } from '../api/client';
import { useApi, useRefreshOnFocus } from '../api/hooks';
import { homeApi, searchApi } from '../api/services';
import type { Category, TaskerCard } from '../api/types';
import { navigationRef } from '../navigation/navigationRef';
import { personInitials, whenOf } from '../components/jobs';
import { useApp } from '../state/AppState';
import { BellButton } from '../components/BellButton';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';
import { imageUri } from '../utils/image';

const HOW: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'plus', title: 'Post', sub: 'Describe the job – free' },
  { icon: 'chat', title: 'Compare', sub: 'Quotes & reviews' },
  { icon: 'check', title: 'Book', sub: 'Pay after it’s done' },
];

type SearchResult = { categories: Category[]; titles: { title: string; categoryId: string }[] };

export function HomeScreen({ navigation }: TabProps<'Home'>) {
  const { user, categories: allCategories, resetDraft, setDraft } = useApp();
  const home = useApi(() => homeApi.get(), []);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [results, setResults] = useState<SearchResult | null>(null);
  const [searching, setSearching] = useState(false);

  // Refetch when coming back (e.g. after posting a job or changing suburb).
  useRefreshOnFocus(home.refresh);

  // Debounced trade/title search.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      searchApi
        .categories(q)
        .then(r => setResults(r.data), () => setResults({ categories: [], titles: [] }))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const startJob = (p: { title?: string; categoryId?: string | null }) => {
    resetDraft();
    setDraft({ title: (p.title ?? '').slice(0, 60), categoryId: p.categoryId ?? null });
    setQuery('');
    navigation.navigate('PostTask');
  };

  const h = home.data;
  const firstName = h?.user.firstName ?? user?.firstName ?? '';
  const initials = h?.user.initials ?? user?.initials ?? (firstName[0] ?? '').toUpperCase();
  const place = h?.user.homePlace ?? user?.homePlace;
  const cats = (h?.categories?.length ? h.categories : allCategories).slice(0, 8);
  const job = h?.activeJob;
  const unread = h?.unreadNotifications ?? 0;

  return (
    <Screen bottomInset={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={home.refreshing} onRefresh={home.refresh} tintColor={C.blue} colors={[C.blue]} />}
        contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + 24 }}>
        {/* Greeting */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar initials={initials || 'ME'} image={h?.user.avatar ?? user?.avatar} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w={800} size={15}>
              G’day{firstName ? `, ${firstName}` : ''}
            </T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={place ? `Location ${place.label}. Change` : 'Set your suburb'}
              onPress={() => navigation.navigate('LocationPicker', { purpose: 'home' })}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="pin" size={13} color={C.orange} />
              <T w={600} size={12} color={place ? C.muted : C.blue}>
                {place?.label ?? 'Set your suburb'}
              </T>
              <Icon name="chevron" size={12} strokeWidth={2.4} color={C.muted} />
            </Pressable>
          </View>
          <BellButton fallbackUnread={unread} />
        </View>

        <T w={800} size={28} lh={1.15} ls={-0.025} accessibilityRole="header">
          What needs <T w={800} size={28} color={C.blue}>fixing</T> today?
        </T>

        {/* Search */}
        <View
          style={[
            glass,
            { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.88)' },
            searchFocused && { borderColor: C.blue, borderWidth: 1.5, boxShadow: '0 0 0 4px rgba(10,77,140,0.12)' },
          ]}>
          <Icon name="search" color={searchFocused ? C.blue : C.muted} />
          <TextInput
            accessibilityLabel="Search services"
            placeholder="Leaking tap, new power point…"
            placeholderTextColor={C.placeholder}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onSubmitEditing={() => query.trim() && startJob({ title: query.trim(), categoryId: results?.titles[0]?.categoryId ?? results?.categories[0]?.id })}
            returnKeyType="go"
            style={{ flex: 1, padding: 0, fontFamily: F[500], fontSize: 14, color: C.ink }}
          />
          {searching && <ActivityIndicator size="small" color={C.blue} />}
        </View>
        {results && (
          <Glass radius={18} style={{ paddingVertical: 6, marginTop: -6 }}>
            {results.titles.slice(0, 5).map((t, i) => (
              <Pressable
                key={`t${i}`}
                accessibilityRole="button"
                onPress={() => startJob(t)}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 }, pressed && { backgroundColor: C.blueSoft }]}>
                <Icon name="plus" size={14} strokeWidth={2.6} color={C.orange} />
                <T w={700} size={14} style={{ flex: 1 }}>
                  {t.title}
                </T>
              </Pressable>
            ))}
            {results.categories.slice(0, 3).map(c => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => startJob({ title: query.trim(), categoryId: c.id })}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 }, pressed && { backgroundColor: C.blueSoft }]}>
                <Icon name={categoryIcon(c)} size={16} color={C.blue} />
                <T w={600} size={14} color={C.muted} style={{ flex: 1 }}>
                  {c.name}
                </T>
              </Pressable>
            ))}
            {!results.titles.length && !results.categories.length && (
              <Pressable accessibilityRole="button" onPress={() => startJob({ title: query.trim() })} style={{ paddingVertical: 10, paddingHorizontal: 14 }}>
                <T w={600} size={14} color={C.blue}>
                  Post “{query.trim()}” as a job
                </T>
              </Pressable>
            )}
          </Glass>
        )}

        {home.loading && !h ? (
          <LoadingState />
        ) : home.error && !h ? (
          <ErrorState error={home.error} onRetry={home.reload} />
        ) : (
          <>
            {/* Trades */}
            <SectionHeader title="Choose a trade" />
            {cats.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {cats.map(c => (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Post a ${c.name} job`}
                    onPress={() => startJob({ categoryId: c.id })}
                    style={({ pressed }) => [
                      pressed ? selectedBlue : glass,
                      { width: '22.4%', flexGrow: 1, alignItems: 'center', gap: 6, paddingTop: 12, paddingBottom: 10, borderRadius: 18 },
                      pressed && { transform: [{ scale: 0.95 }] },
                    ]}>
                    {({ pressed }) => (
                      <>
                        <View
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: pressed ? 'rgba(255,255,255,0.16)' : C.blueSoft,
                            borderWidth: 1,
                            borderColor: pressed ? 'rgba(255,255,255,0.22)' : C.border,
                          }}>
                          <Icon name={categoryIcon(c)} size={21} strokeWidth={1.8} color={pressed ? C.white : C.blue} />
                        </View>
                        <T w={700} size={11.5} color={pressed ? C.white : C.ink} numberOfLines={1}>
                          {c.name}
                        </T>
                      </>
                    )}
                  </Pressable>
                ))}
              </View>
            ) : (
              <T size={13} color={C.muted}>
                Trades will appear here once they’re available in your area.
              </T>
            )}

            {/* Active job */}
            {job && (
              <>
                <SectionHeader title="Your active job" action="All jobs" onAction={() => navigation.navigate('Jobs')} />
                <PressCard onPress={() => navigation.navigate('JobDetail', { taskId: job.id })} style={{ gap: 12, paddingVertical: 14, paddingHorizontal: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <IconTile icon={categoryIcon(job.category as Category)} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T w={800} size={11} ls={0.08} color={C.orangeDeep}>
                        ACTIVE JOB
                      </T>
                      <T w={700} size={15} numberOfLines={1}>
                        {job.title}
                      </T>
                      {whenOf(job) ? (
                        <T size={12} color={C.muted} numberOfLines={1}>
                          {[job.badge?.label, whenOf(job)].filter(Boolean).join(' · ')}
                        </T>
                      ) : null}
                    </View>
                    <View style={{ width: 32, height: 32, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="chevron" size={16} strokeWidth={2.4} color={C.blue} />
                    </View>
                  </View>
                  {job.progress && job.progress.total > 0 && (
                    <>
                      <View style={{ height: 1, backgroundColor: C.divider }} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
                          {Array.from({ length: job.progress.total }, (_, i) => (
                            <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < job.progress!.current ? C.blue : C.blueSoft2 }} />
                          ))}
                        </View>
                        <T w={700} size={11} color={C.muted}>
                          {job.progress.current}/{job.progress.total} steps
                        </T>
                      </View>
                    </>
                  )}
                </PressCard>
              </>
            )}

            <TopTradies lat={user?.homePlace?.lat} lng={user?.homePlace?.lng} />

            {/* How it works */}
            <SectionHeader title="How TradeMate works" />
            <Glass style={{ flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 8 }}>
              {HOW.map((s, i) => (
                <View key={s.title} style={[{ flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 6 }, i > 0 && { borderLeftWidth: 1, borderLeftColor: C.divider }]}>
                  <IconTile icon={s.icon} size={36} radius={12} bg={i === 2 ? C.orangeTint : C.blueSoft} color={i === 2 ? C.orangeDeep : C.blue} iconSize={18} />
                  <T w={800} size={13}>
                    {i + 1}. {s.title}
                  </T>
                  <T w={500} size={11} lh={1.35} color={C.muted} center>
                    {s.sub}
                  </T>
                </View>
              ))}
            </Glass>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

/**
 * Best-rated real tradies (GET /taskers): those serving the user's suburb, or, when nobody does
 * (or no home suburb is set), the best rated anywhere. Hidden when there's nothing to show.
 */
function TopTradies({ lat, lng }: { lat?: number; lng?: number }) {
  const [list, setList] = useState<TaskerCard[]>([]);
  const [near, setNear] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const fetchList = (q: Record<string, number>) =>
      api.get<TaskerCard[]>('/taskers', { ...q, limit: 10 }).then(
        r => (Array.isArray(r.data) ? r.data : []),
        () => [] as TaskerCard[],
      );
    (async () => {
      const nearby = lat != null && lng != null ? await fetchList({ lat, lng }) : [];
      const result = nearby.length ? nearby : await fetchList({});
      if (cancelled) return;
      setNear(nearby.length > 0);
      setList(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);
  if (!list.length) return null;
  return (
    <>
      <SectionHeader title={near ? 'Top-rated near you' : 'Top-rated tradies'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginVertical: -12 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 }}>
        {list.map((t, i) => (
          <PressCard
            key={t.userId ?? i}
            radius={22}
            label={`${t.displayName}, view profile`}
            onPress={t.userId ? () => navigationRef.navigate('TradieProfile', { userId: t.userId, name: t.displayName }) : undefined}
            style={{ width: 176, overflow: 'hidden' }}>
            {/* Photo across the top of the card; initials on a soft tile when there's none. */}
            <View style={{ height: 150, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' }}>
              {imageUri(t.avatar, 'large') ? (
                <Image source={{ uri: imageUri(t.avatar, 'large') }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} />
              ) : (
                <T w={800} size={40} color={C.blue}>
                  {personInitials(t)}
                </T>
              )}
              {t.stats?.ratingAvg ? (
                <View style={{ position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)' }}>
                  <Icon name="star" filled size={12} color={C.orange} />
                  <T w={800} size={12}>
                    {t.stats.ratingAvg.toFixed(1)}
                  </T>
                  {t.stats.ratingCount ? (
                    <T w={600} size={11} color={C.muted}>
                      ({t.stats.ratingCount})
                    </T>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View style={{ gap: 4, padding: 12 }}>
              <T w={800} size={14} numberOfLines={1}>
                {t.displayName}
              </T>
              {t.headline ? (
                <T w={600} size={11} color={C.muted} numberOfLines={2}>
                  {t.headline}
                </T>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                {!t.stats?.ratingAvg ? <Pill label="New" bg="#FFF4E6" color={C.orangeDeep} size={10} w={700} /> : null}
                {t.yearsExperience ? <Pill label={`${t.yearsExperience} yrs`} bg={C.blueSoft} color={C.blue} size={10} w={700} /> : null}
              </View>
            </View>
          </PressCard>
        ))}
      </ScrollView>
    </>
  );
}
