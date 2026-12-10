import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { Avatar, Button, Glass, IconTile, Pill, Screen, Segmented, T } from '../components/ui';
import { categoryIcon } from '../components/states';
import { C } from '../theme';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { ListFooter, ProgressSteps, TaskRow, personInitials, refreshControl, whenOf } from '../components/jobs';
import { usePaginated, useRefreshOnFocus } from '../api/hooks';
import { MineTab, tasksApi } from '../api/services';
import type { TaskSummary } from '../api/types';
import { useApp } from '../state/AppState';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';

const EMPTY: Record<MineTab, { title: string; poster: string; tasker: string }> = {
  active: {
    title: 'No active jobs',
    poster: 'Post a job and local tradies will send you quotes.',
    tasker: 'Jobs you’re booked for show up here.',
  },
  completed: { title: 'Nothing completed yet', poster: 'Finished jobs will be listed here.', tasker: 'Finished jobs will be listed here.' },
  cancelled: { title: 'No cancelled jobs', poster: 'Good news – nothing has been cancelled.', tasker: 'Good news – nothing has been cancelled.' },
};

export function MyJobsScreen({ navigation }: TabProps<'Jobs'>) {
  const { user } = useApp();
  const as = user?.activeRole ?? 'poster';
  const [tab, setTab] = useState<MineTab>('active');
  const list = usePaginated<TaskSummary>(cursor => tasksApi.mine(tab, as, cursor), [tab, as]);
  const counts = list.meta.counts ?? {};
  const updates = list.items.filter(t => t.badge?.highlight).length;
  // The first booked job is shown expanded with its progress tracker.
  const expandedId = tab === 'active' ? list.items.find(t => t.status === 'assigned')?.id : undefined;

  // Statuses change elsewhere (accepting a quote, cancelling), so refresh quietly on focus.
  useRefreshOnFocus(list.refresh);

  const label = (id: MineTab, text: string) => (typeof counts[id] === 'number' ? `${text} (${counts[id]})` : text);

  return (
    <Screen bottomInset={false}>
      <View style={{ gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T w={800} size={28} ls={-0.025} accessibilityRole="header">
            My jobs
          </T>
          {updates > 0 && <Pill label={`${updates} update${updates > 1 ? 's' : ''}`} />}
        </View>
        <Segmented<MineTab>
          value={tab}
          onChange={setTab}
          options={[
            { id: 'active', label: label('active', 'Active') },
            { id: 'completed', label: label('completed', 'Done') },
            { id: 'cancelled', label: label('cancelled', 'Cancelled') },
          ]}
        />
      </View>

      {list.loading ? (
        <LoadingState label="Loading your jobs…" />
      ) : list.error && !list.items.length ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={list.error} onRetry={list.reload} />
        </View>
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={t => t.id}
          refreshControl={refreshControl(list.refreshing, list.refresh)}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: TAB_BAR_SPACE + 20 }}
          ListFooterComponent={<ListFooter loadingMore={list.loadingMore} />}
          ListEmptyComponent={
            <EmptyState
              title={EMPTY[tab].title}
              body={EMPTY[tab][as]}
              action={
                tab === 'active' && as === 'poster' ? (
                  <Button label="Post a job" variant="orange" height={44} radius={14} size={14} style={{ alignSelf: 'stretch' }} onPress={() => navigation.navigate('PostTask')} />
                ) : tab === 'active' && as === 'tasker' ? (
                  <Button label="Find work" variant="soft" height={44} radius={14} size={14} style={{ alignSelf: 'stretch' }} onPress={() => navigation.navigate('Home')} />
                ) : undefined
              }
            />
          }
          renderItem={({ item }) =>
            item.id === expandedId ? (
              <BookedCard task={item} asTasker={as === 'tasker'} onPress={() => navigation.navigate('JobDetail', { taskId: item.id })} />
            ) : (
              <TaskRow task={item} onPress={() => navigation.navigate('JobDetail', { taskId: item.id })} />
            )
          }
        />
      )}
    </Screen>
  );
}


function BookedCard({ task, asTasker, onPress }: { task: TaskSummary; asTasker: boolean; onPress: () => void }) {
  // Customers see who they booked; tradies see who booked them.
  const other = asTasker ? task.poster : task.booking?.tasker;
  return (
    <Glass radius={24} style={{ gap: 12, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={categoryIcon(task.category)} size={44} bg={C.blue} color={C.white} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w={800} size={16} numberOfLines={2}>
            {task.title}
          </T>
          <T w={600} size={12} color={C.muted}>
            {[task.category?.name, task.booking?.price?.label].filter(Boolean).join(' · ')}
          </T>
        </View>
        {task.badge?.label ? <Pill label={task.badge.label} size={11} bg={task.badge.highlight ? C.orange : C.blueSoft} color={task.badge.highlight ? C.onOrange : C.blue} /> : null}
      </View>
      {other ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar initials={personInitials(other)} image={other?.avatar} size={32} radius={11} ring={false} />
          <T w={700} size={13} style={{ flex: 1 }}>
            {other.displayName}
          </T>
          <T w={600} size={12} color={C.muted}>
            {whenOf(task)}
          </T>
        </View>
      ) : null}
      <View style={{ height: 1, backgroundColor: C.divider }} />
      <ProgressSteps progress={task.progress} />
      <Button label="View job" variant="soft" height={44} radius={14} size={13} onPress={onPress} />
    </Glass>
  );
}
