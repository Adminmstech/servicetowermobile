import React, { useEffect } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { C } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Screen, T, TopBar } from '../components/ui';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { ListFooter, refreshControl } from '../components/jobs';
import { usePaginated, useRefreshOnFocus } from '../api/hooks';
import { notificationsApi } from '../api/services';
import type { AppNotification } from '../api/types';
import { routePush } from '../navigation/pushRouting';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';
import { timeAgo } from '../utils/format';

function iconFor(type: string): IconName {
  if (type.startsWith('offer_accepted')) return 'check';
  if (type.startsWith('offer')) return 'send';
  if (type === 'task_completion_requested' || type === 'task_completed') return 'check';
  if (type === 'task_posted') return 'plus';
  if (type.startsWith('task_')) return 'jobs';
  if (type === 'job_reminder' || type === 'roster_summary') return 'clock';
  if (type === 'tradie_on_way') return 'pin';
  if (type.startsWith('message')) return 'chat';
  if (type.startsWith('review')) return 'star';
  if (type.startsWith('verification')) return 'check';
  if (type.startsWith('invoice')) return 'receipt';
  if (type.startsWith('subscription')) return 'star';
  return 'bell';
}

/** The bell on Home: quotes, bookings, cancellations and completion requests. */
export function NotificationsScreen({ navigation }: RootProps<'Notifications'>) {
  const { refreshBadges, badges } = useApp();
  const list = usePaginated(cursor => notificationsApi.list(cursor), []);
  useRefreshOnFocus(list.refresh);
  const unread = list.items.some(n => !n.read);

  // Keep the bell dot in step with this list.
  useEffect(() => {
    if (!list.loading) refreshBadges();
  }, [list.loading, list.items, refreshBadges]);

  const open = (n: AppNotification) => {
    if (!n.read) {
      list.setItems(items => items.map(x => (x.id === n.id ? { ...x, read: true } : x)));
      notificationsApi.read(n.id).then(refreshBadges, () => undefined);
    }
    routePush({ type: n.type, ...n.data });
  };

  const readAll = async () => {
    list.setItems(items => items.map(x => ({ ...x, read: true })));
    await notificationsApi.readAll().catch(() => undefined);
    refreshBadges();
  };

  return (
    <Screen>
      <TopBar
        title="Notifications"
        titleSize={18}
        onBack={() => navigation.goBack()}
        right={
          unread || badges.notifications ? (
            <Pressable accessibilityRole="button" onPress={readAll} hitSlop={10}>
              <T w={700} size={13} color={C.blue}>
                Mark all read
              </T>
            </Pressable>
          ) : undefined
        }
      />
      {list.loading ? (
        <LoadingState />
      ) : list.error && !list.items.length ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={list.error} onRetry={list.reload} />
        </View>
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={n => n.id}
          refreshControl={refreshControl(list.refreshing, list.refresh)}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyState icon="bell" title="No notifications yet" body="New quotes, bookings and job updates will show up here." />
          }
          ListFooterComponent={<ListFooter loadingMore={list.loadingMore} />}
          renderItem={({ item: n }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}`}
              onPress={() => open(n)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                gap: 12,
                padding: 14,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: n.read ? C.border : 'rgba(10,77,140,0.25)',
                backgroundColor: n.read ? 'rgba(255,255,255,0.7)' : '#EEF4FB',
                opacity: pressed ? 0.85 : 1,
              })}>
              <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: n.read ? C.blueSoft : C.blue, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={iconFor(n.type)} size={18} color={n.read ? C.blue : C.white} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T w={n.read ? 700 : 800} size={14} style={{ flex: 1 }} numberOfLines={1}>
                    {n.title}
                  </T>
                  <T w={600} size={11} color={C.muted}>
                    {timeAgo(n.createdAt)}
                  </T>
                </View>
                <T size={13} lh={1.4} color={C.muted}>
                  {n.body}
                </T>
              </View>
              {!n.read && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.orange, marginTop: 6 }} />}
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}
