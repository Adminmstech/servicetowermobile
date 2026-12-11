import React, { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../components/Icon';
import { Avatar, Glass, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { PhotoViewer } from '../components/PhotoViewer';
import { ListFooter, personInitials, refreshControl } from '../components/jobs';
import { useApi, usePaginated } from '../api/hooks';
import { taskersApi } from '../api/services';
import type { ImageSet, PublicTasker, Review } from '../api/types';
import { RootProps } from '../navigation/types';
import { imageUri } from '../utils/image';
import { timeAgo } from '../utils/format';

/** A tradie's public profile: photo, rating, badges, portfolio and reviews of past jobs. */
export function TradieProfileScreen({ navigation, route }: RootProps<'TradieProfile'>) {
  const { userId, name } = route.params;
  const q = useApi(() => taskersApi.get(userId), [userId]);
  const reviews = usePaginated(cursor => taskersApi.reviews(userId, cursor), [userId]);
  const [viewing, setViewing] = useState<ImageSet>();
  const p = q.data;

  const refresh = () => {
    q.refresh();
    reviews.refresh();
  };

  return (
    <Screen>
      <TopBar title={p?.displayName ?? name ?? 'Tradie'} titleSize={18} onBack={() => navigation.goBack()} />
      {q.loading ? (
        <LoadingState />
      ) : !p ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : (
        <FlatList
          data={reviews.items}
          keyExtractor={r => r.id}
          refreshControl={refreshControl(q.refreshing || reviews.refreshing, refresh)}
          onEndReached={reviews.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          ListHeaderComponent={<ProfileHeader p={p} reviewsTotal={p.stats?.ratingCount ?? 0} onPhoto={setViewing} />}
          renderItem={({ item }) => <ReviewRow r={item} />}
          ListEmptyComponent={
            reviews.loading ? undefined : (
              <T size={13} color={C.muted} style={{ paddingVertical: 8 }}>
                No written reviews yet.
              </T>
            )
          }
          ListFooterComponent={<ListFooter loadingMore={reviews.loadingMore} />}
        />
      )}
      <PhotoViewer uri={viewing ? imageUri(viewing, 'large') : undefined} caption={viewing?.caption} onClose={() => setViewing(undefined)} />
    </Screen>
  );
}

function ProfileHeader({ p, reviewsTotal, onPhoto }: { p: PublicTasker; reviewsTotal: number; onPhoto: (i: ImageSet) => void }) {
  const rating = p.stats?.ratingAvg;
  const checks = [
    p.verified?.id ? 'ID verified' : null,
    p.verified?.abn ? 'ABN verified' : null,
    p.verified?.phone ? 'Phone verified' : null,
  ].filter(Boolean) as string[];
  const since = p.memberSince ? new Date(p.memberSince).getFullYear() : null;

  return (
    <View style={{ gap: 12, marginBottom: 4 }}>
      <Glass radius={26} style={{ alignItems: 'center', gap: 8, paddingTop: 22, paddingBottom: 18, paddingHorizontal: 18 }}>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={`${p.displayName}'s photo`}
          disabled={!p.avatar}
          onPress={() => p.avatar && onPhoto({ ...p.avatar, caption: p.displayName })}>
          {p.avatar ? (
            <View style={{ width: 156, height: 156, borderRadius: 78, padding: 4, backgroundColor: C.white, boxShadow: '0 10px 28px rgba(10,77,140,0.22)' }}>
              <Image source={{ uri: imageUri(p.avatar, 'large') }} resizeMode="cover" style={{ width: '100%', height: '100%', borderRadius: 74 }} />
            </View>
          ) : (
            <Avatar initials={personInitials(p)} size={120} />
          )}
          {p.verified?.id ? (
            <View style={{ position: 'absolute', right: 6, bottom: 6, width: 34, height: 34, borderRadius: 17, backgroundColor: C.orange, borderWidth: 3, borderColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={16} strokeWidth={3} color={C.onOrange} />
            </View>
          ) : null}
        </Pressable>
        <T w={800} size={22} style={{ marginTop: 4 }}>
          {p.displayName}
        </T>
        {p.headline ? (
          <T size={14} color={C.muted} center>
            {p.headline}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFF4E6' }}>
          <Icon name="star" filled size={16} color={C.orange} />
          <T w={800} size={16}>
            {rating ? rating.toFixed(1) : 'New'}
          </T>
          {reviewsTotal ? (
            <T w={600} size={13} color={C.muted}>
              · {reviewsTotal} review{reviewsTotal === 1 ? '' : 's'}
            </T>
          ) : null}
        </View>
      </Glass>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat value={p.stats?.completedTasks != null ? String(p.stats.completedTasks) : '—'} label="Jobs done" />
        <Stat value={p.yearsExperience ? `${p.yearsExperience}` : '—'} label="Years exp." />
        <Stat value={p.stats?.completionRate != null ? `${Math.round(p.stats.completionRate * 100)}%` : '—'} label="Completion" />
      </View>

      {p.badges?.length || checks.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {p.badges?.map((b, i) => (
            <Pill key={`b${i}`} label={b.label} bg={C.blueSoft} color={C.blue} size={11} w={700} />
          ))}
          {checks.map(c => (
            <Pill key={c} label={c} bg="#E8F7EE" color={C.green} size={11} w={700} />
          ))}
        </View>
      ) : null}

      {p.bio || p.skills?.length || p.serviceArea ? (
        <Glass radius={20} style={{ gap: 8, padding: 16 }}>
          <T w={800} size={14}>
            About
          </T>
          {p.bio ? (
            <T size={13} lh={1.45} color={C.ink}>
              {p.bio}
            </T>
          ) : null}
          {p.skills?.length ? (
            <T size={12} color={C.muted}>
              {p.skills.map(s => s.name).join(' · ')}
            </T>
          ) : null}
          {p.serviceArea ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="pin" size={14} color={C.muted} />
              <T size={12} color={C.muted}>
                Works within {p.serviceArea.radiusKm} km of {p.serviceArea.label}
                {since ? ` · on TradeMate since ${since}` : ''}
              </T>
            </View>
          ) : null}
        </Glass>
      ) : null}

      {p.portfolio?.length ? (
        <View style={{ gap: 8 }}>
          <T w={800} size={15}>
            Previous work
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {p.portfolio.map((img, i) => (
              <Pressable key={img.id ?? i} accessibilityRole="imagebutton" accessibilityLabel={img.caption ?? 'Portfolio photo'} onPress={() => onPhoto(img)}>
                <Image source={{ uri: imageUri(img, 'small') }} style={{ width: 104, height: 104, borderRadius: 14, backgroundColor: C.line }} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <T w={800} size={15} style={{ marginTop: 4 }}>
        Reviews
      </T>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Glass radius={18} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12 }}>
      <T w={800} size={17} color={C.blue}>
        {value}
      </T>
      <T w={600} size={11} color={C.muted}>
        {label}
      </T>
    </Glass>
  );
}

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Icon key={n} name="star" filled={n <= value} size={size} color={n <= value ? C.orange : C.line} />
      ))}
    </View>
  );
}

function ReviewRow({ r }: { r: Review }) {
  return (
    <Glass radius={18} style={{ gap: 6, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar initials={personInitials(r.reviewer ?? { displayName: '?' })} image={r.reviewer?.avatar} size={34} radius={12} />
        <View style={{ flex: 1 }}>
          <T w={800} size={13}>
            {r.reviewer?.displayName ?? 'Former customer'}
          </T>
          <T size={11} color={C.muted} numberOfLines={1}>
            {r.taskTitle} · {timeAgo(r.createdAt)}
          </T>
        </View>
        <Stars value={r.rating} />
      </View>
      {r.comment ? (
        <T size={13} lh={1.45}>
          {r.comment}
        </T>
      ) : null}
    </Glass>
  );
}
