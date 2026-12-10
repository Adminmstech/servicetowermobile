import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../components/Icon';
import { Avatar, IconTile, Pill, PressCard, Screen, Segmented, T } from '../components/ui';
import { EmptyState, ErrorState, LoadingState, categoryIcon } from '../components/states';
import { ListFooter, distanceLabel, refreshControl, suburbOf } from '../components/jobs';
import { useApi, usePaginated, useRefreshOnFocus } from '../api/hooks';
import { taskerApi, tasksApi } from '../api/services';
import type { TaskSummary } from '../api/types';
import { useApp } from '../state/AppState';
import { BellButton } from '../components/BellButton';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';

type Sort = 'newest' | 'nearest' | 'budget';

export function TaskerFeedScreen({ navigation }: TabProps<'Home'>) {
  const { user } = useApp();
  const [sort, setSort] = useState<Sort>('newest');
  const [mySkills, setMySkills] = useState(true);
  const feed = usePaginated<TaskSummary>(cursor => tasksApi.feed({ sort, mySkills, cursor }), [sort, mySkills]);
  const profile = useApi(() => taskerApi.profile(), []);
  useRefreshOnFocus(() => {
    feed.refresh();
    profile.refresh();
  });

  const missing = profile.data?.completion?.missing ?? [];
  const incomplete = profile.data ? profile.data.completion?.complete === false || missing.length > 0 : false;

  const header = (
    <View style={{ gap: 14, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={user?.initials ?? user?.firstName?.[0] ?? '?'} image={user?.avatar} size={44} radius={15} />
        <View style={{ flex: 1 }}>
          <T w={600} size={13} color={C.muted}>
            G’day{user?.firstName ? `, ${user.firstName}` : ''}
          </T>
          <T w={800} size={22} ls={-0.02} accessibilityRole="header">
            Jobs near you
          </T>
          {typeof feed.meta.radiusKm === 'number' ? (
            <T w={600} size={12} color={C.muted}>
              Within {feed.meta.radiusKm} km{profile.data?.serviceArea?.label ? ` of ${profile.data.serviceArea.label}` : ''}
            </T>
          ) : null}
        </View>
        <BellButton />
      </View>

      {incomplete ? (
        <PressCard
          onPress={() => navigation.navigate('TaskerProfile', { missing })}
          radius={20}
          label="Finish your tradie profile"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderColor: C.orangeBorder, backgroundColor: '#FFF6EC' }}>
          <IconTile icon="profile" size={40} radius={13} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w={800} size={14}>
              Finish your profile to quote
            </T>
            <T size={12} color={C.muted} numberOfLines={2}>
              {missing.length ? `Still needed: ${missing.join(', ')}` : 'A few details are still missing.'}
            </T>
          </View>
          <Icon name="chevron" size={16} strokeWidth={2.2} color={C.orangeDeep} />
        </PressCard>
      ) : null}

      <Segmented<Sort>
        value={sort}
        onChange={setSort}
        height={38}
        options={[
          { id: 'newest', label: 'Newest' },
          { id: 'nearest', label: 'Nearest' },
          { id: 'budget', label: 'Top budget' },
        ]}
      />
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: mySkills }}
        onPress={() => setMySkills(v => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: C.blue, backgroundColor: mySkills ? C.blue : C.white, alignItems: 'center', justifyContent: 'center' }}>
          {mySkills && <Icon name="check" size={12} strokeWidth={3.2} color={C.white} />}
        </View>
        <T w={700} size={13}>
          Only jobs matching my skills
        </T>
      </Pressable>
    </View>
  );

  return (
    <Screen bottomInset={false}>
      {feed.loading ? (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 18 }}>
          {header}
          <LoadingState label="Finding jobs…" />
        </View>
      ) : (
        <FlatList
          data={feed.items}
          keyExtractor={t => t.id}
          ListHeaderComponent={header}
          refreshControl={refreshControl(feed.refreshing, feed.refresh)}
          onEndReached={feed.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + 20 }}
          ListFooterComponent={<ListFooter loadingMore={feed.loadingMore} />}
          ListEmptyComponent={
            feed.error ? (
              <ErrorState error={feed.error} onRetry={feed.reload} />
            ) : (
              <EmptyState
                icon="search"
                title="No jobs right now"
                body={mySkills ? 'Nothing matches your skills yet. Turn off the skills filter or pull down to check again.' : 'Pull down to check again soon.'}
              />
            )
          }
          renderItem={({ item }) => <FeedCard task={item} onPress={() => navigation.navigate('JobDetail', { taskId: item.id })} />}
        />
      )}
    </Screen>
  );
}

function FeedCard({ task, onPress }: { task: TaskSummary; onPress: () => void }) {
  const where = [suburbOf(task), distanceLabel(task.distanceKm)].filter(Boolean).join(' · ');
  return (
    <PressCard onPress={onPress} radius={22} label={task.title} style={{ gap: 10, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <IconTile icon={categoryIcon(task.category)} size={42} radius={14} bg={C.blueSoft} color={C.blue} />
        <View style={{ flex: 1, gap: 3 }}>
          <T w={800} size={15} numberOfLines={2}>
            {task.title}
          </T>
          {task.category?.name || task.poster?.displayName ? (
            <T w={600} size={12} color={C.muted}>
              {[task.category?.name, task.poster?.displayName].filter(Boolean).join(' · ')}
            </T>
          ) : null}
        </View>
        {task.budget?.label ? (
          <T w={800} size={18} color={C.blue}>
            {task.budget.label}
          </T>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        {task.schedule?.label ? <Pill label={task.schedule.label} bg={C.blueSoft} color={C.blue} size={11} w={700} /> : null}
        {where ? <Pill label={where} bg={C.blueSoft} color={C.blue} size={11} w={700} /> : null}
        {typeof task.offersCount === 'number' ? (
          <Pill label={`${task.offersCount} quote${task.offersCount === 1 ? '' : 's'}`} bg={C.orangeTint} color={C.orangeText} size={11} w={700} />
        ) : null}
        {task.myOffer ? <Pill label="Quoted" bg={C.orange} color={C.onOrange} size={11} /> : null}
      </View>
    </PressCard>
  );
}
