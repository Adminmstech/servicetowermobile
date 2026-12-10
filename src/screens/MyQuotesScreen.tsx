import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { C } from '../theme';
import { Pill, PressCard, Screen, Segmented, T, TopBar } from '../components/ui';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { ListFooter, refreshControl } from '../components/jobs';
import { usePaginated, useRefreshOnFocus } from '../api/hooks';
import { offersApi } from '../api/services';
import type { MyOffer } from '../api/types';
import { RootProps } from '../navigation/types';

type Status = 'pending' | 'accepted' | 'closed';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Waiting',
  accepted: 'Booked',
  withdrawn: 'Withdrawn',
  declined: 'Not chosen',
  expired: 'Expired',
};

const EMPTY: Record<Status, string> = {
  pending: 'Quotes waiting on a customer’s decision show up here.',
  accepted: 'When a customer books you, the job shows up here.',
  closed: 'Withdrawn and unsuccessful quotes show up here.',
};

export function MyQuotesScreen({ navigation }: RootProps<'MyQuotes'>) {
  const [status, setStatus] = useState<Status>('pending');
  const list = usePaginated<MyOffer>(cursor => offersApi.mine(status, cursor), [status]);
  useRefreshOnFocus(list.refresh);
  const counts = list.meta.counts ?? {};
  const label = (id: Status, text: string) => (typeof counts[id] === 'number' ? `${text} (${counts[id]})` : text);

  return (
    <Screen>
      <TopBar title="My quotes" titleSize={18} onBack={() => navigation.goBack()} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <Segmented<Status>
          value={status}
          onChange={setStatus}
          options={[
            { id: 'pending', label: label('pending', 'Pending') },
            { id: 'accepted', label: label('accepted', 'Won') },
            { id: 'closed', label: label('closed', 'Closed') },
          ]}
        />
      </View>
      {list.loading ? (
        <LoadingState />
      ) : list.error && !list.items.length ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={list.error} onRetry={list.reload} />
        </View>
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={o => o.id}
          refreshControl={refreshControl(list.refreshing, list.refresh)}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}
          ListFooterComponent={<ListFooter loadingMore={list.loadingMore} />}
          ListEmptyComponent={<EmptyState icon="send" title="No quotes here" body={EMPTY[status]} />}
          renderItem={({ item }) => {
            const task = item.task;
            return (
              <PressCard
                radius={20}
                label={task?.title ?? 'Quote'}
                onPress={task?.id ? () => navigation.navigate('JobDetail', { taskId: task.id }) : undefined}
                style={{ gap: 8, paddingVertical: 12, paddingHorizontal: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w={800} size={14} numberOfLines={2}>
                      {task?.title ?? 'Job'}
                    </T>
                    <T size={12} color={C.muted} numberOfLines={1}>
                      {[task?.poster?.displayName, task?.placeLabel].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                  <T w={800} size={17} color={C.blue}>
                    {item.total?.label}
                  </T>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {item.slot?.label ? <Pill label={item.slot.label} bg={C.blueSoft} color={C.blue} size={11} w={700} /> : null}
                  {item.status ? <Pill label={STATUS_LABEL[item.status] ?? item.status} size={11} /> : null}
                </View>
              </PressCard>
            );
          }}
        />
      )}
    </Screen>
  );
}
