import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { C } from '../theme';
import { Avatar, Screen, T } from '../components/ui';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { ListFooter, personInitials, refreshControl } from '../components/jobs';
import { usePaginated, useRefreshOnFocus } from '../api/hooks';
import { chatApi } from '../api/services';
import type { Conversation } from '../api/types';
import { useApp } from '../state/AppState';
import { TabProps } from '../navigation/types';
import { TAB_BAR_SPACE } from '../navigation/TabBar';
import { timeAgo } from '../utils/format';

/** Messages tab: one thread per quote. Falls back to a notice on servers without chat. */
export function ChatScreen(props: TabProps<'Chat'>) {
  const { config } = useApp();
  if (!config.features?.chat) return <ChatUnavailable />;
  return <Inbox {...props} />;
}

function Inbox({ navigation }: TabProps<'Chat'>) {
  const { refreshBadges } = useApp();
  const list = usePaginated(cursor => chatApi.list(cursor), []);
  useRefreshOnFocus(() => {
    list.refresh();
    refreshBadges();
  });

  return (
    <Screen bottomInset={false}>
      <T w={800} size={28} ls={-0.025} accessibilityRole="header" style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 }}>
        Messages
      </T>
      {list.loading ? (
        <LoadingState />
      ) : list.error && !list.items.length ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={list.error} onRetry={list.reload} />
        </View>
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={c => c.id}
          refreshControl={refreshControl(list.refreshing, list.refresh)}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 4, paddingBottom: TAB_BAR_SPACE + 24, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyState
              icon="chat"
              title="No messages yet"
              body="Message a tradie from their quote, or a customer from a job you’ve quoted on. Chats stay here."
            />
          }
          ListFooterComponent={<ListFooter loadingMore={list.loadingMore} />}
          renderItem={({ item }) => <Row c={item} onPress={() => navigation.navigate('ChatThread', { conversationId: item.id })} />}
        />
      )}
    </Screen>
  );
}

function Row({ c, onPress }: { c: Conversation; onPress: () => void }) {
  const name = c.other?.displayName ?? 'TradeMate user';
  const unread = c.unread > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${c.task?.title ?? ''}${unread ? `, ${c.unread} unread` : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: C.border,
        backgroundColor: 'rgba(255,255,255,0.78)',
        opacity: pressed ? 0.85 : 1,
      })}>
      <Avatar initials={personInitials(c.other ?? undefined)} image={c.other?.avatar} size={46} radius={16} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w={800} size={15} style={{ flex: 1 }} numberOfLines={1}>
            {name}
          </T>
          {c.lastMessageAt ? (
            <T w={600} size={11} color={unread ? C.blue : C.muted}>
              {timeAgo(c.lastMessageAt)}
            </T>
          ) : null}
        </View>
        <T w={600} size={12} color={C.orangeDeep} numberOfLines={1}>
          {c.task?.title ?? 'Job'}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w={unread ? 700 : 500} size={13} color={unread ? C.ink : C.muted} style={{ flex: 1 }} numberOfLines={1}>
            {c.lastMessage ? `${c.lastMessage.mine ? 'You: ' : ''}${c.lastMessage.text}` : 'No messages yet'}
          </T>
          {unread ? (
            <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center' }}>
              <T w={800} size={11} color={C.onOrange}>
                {c.unread > 99 ? '99+' : c.unread}
              </T>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Servers without chat: an honest notice, no fake conversations. */
function ChatUnavailable() {
  return (
    <Screen bottomInset={false}>
      <View style={{ flex: 1, gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + 20 }}>
        <T w={800} size={28} ls={-0.025} accessibilityRole="header">
          Messages
        </T>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            icon="chat"
            title="Messaging is coming soon"
            body="You’ll be able to chat with tradies here. Until then, once a job is booked its details – including the address – appear in My jobs."
          />
          <T size={12} color={C.muted} center style={{ marginTop: 12 }}>
            For your safety, contact details are only shared after booking.
          </T>
        </View>
      </View>
    </Screen>
  );
}
