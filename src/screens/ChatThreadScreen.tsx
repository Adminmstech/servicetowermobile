import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { C, F } from '../theme';
import { Icon } from '../components/Icon';
import { Avatar, IconButton, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { personInitials } from '../components/jobs';
import { KeyboardView } from '../components/KeyboardView';
import { ApiError, errorMessage } from '../api/client';
import { chatApi } from '../api/services';
import type { ChatMessage, Conversation } from '../api/types';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';
import { clockTime } from '../utils/format';

const POLL_MS = 4000;

/** One chat (customer ↔ tradie, per quote). Polls for new messages while open. */
export function ChatThreadScreen({ navigation, route }: RootProps<'ChatThread'>) {
  const { config, refreshBadges } = useApp();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const cursor = useRef<string | null>(null);
  const hasMore = useRef(false);
  const maxLen = config.limits?.messageLength ?? 2000;

  // Resolve the conversation (by id, or by quote: created on first open).
  const loadConversation = useCallback(async () => {
    setError(null);
    try {
      const r = route.params.conversationId ? await chatApi.get(route.params.conversationId) : await chatApi.forOffer(route.params.offerId!);
      setConv(r.data);
      return r.data;
    } catch (e) {
      setError(e);
      return null;
    }
  }, [route.params.conversationId, route.params.offerId]);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  const markRead = useCallback(
    (id: string) => {
      chatApi.read(id).then(refreshBadges, () => undefined);
    },
    [refreshBadges],
  );

  // Newest page; merges with what we have so polling never loses older pages.
  const fetchLatest = useCallback(
    async (id: string, first = false) => {
      try {
        const r = await chatApi.messages(id);
        const latest = Array.isArray(r.data) ? r.data : [];
        if (first) {
          cursor.current = r.meta.pagination?.nextCursor ?? null;
          hasMore.current = !!r.meta.pagination?.hasMore;
          setMessages(latest);
          markRead(id);
          return;
        }
        setMessages(prev => {
          const known = new Set(prev.map(m => m.id));
          const fresh = latest.filter(m => !known.has(m.id));
          if (fresh.some(m => !m.mine)) markRead(id);
          return fresh.length ? [...fresh, ...prev] : prev;
        });
      } catch {
        // Keep what we have; the next poll retries.
      }
    },
    [markRead],
  );

  useEffect(() => {
    if (conv?.id) fetchLatest(conv.id, true);
  }, [conv?.id, fetchLatest]);

  // Poll only while this screen is focused.
  useFocusEffect(
    useCallback(() => {
      if (!conv?.id) return;
      const id = conv.id;
      const timer = setInterval(() => fetchLatest(id), POLL_MS);
      return () => clearInterval(timer);
    }, [conv?.id, fetchLatest]),
  );

  const loadOlder = async () => {
    if (!conv || !hasMore.current || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const r = await chatApi.messages(conv.id, cursor.current);
      cursor.current = r.meta.pagination?.nextCursor ?? null;
      hasMore.current = !!r.meta.pagination?.hasMore;
      setMessages(prev => {
        const known = new Set(prev.map(m => m.id));
        return [...prev, ...(r.data ?? []).filter(m => !known.has(m.id))];
      });
    } catch {
      // Try again on the next scroll.
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!conv || !body || sending) return;
    setSending(true);
    setSendError(undefined);
    try {
      const r = await chatApi.send(conv.id, body);
      setText('');
      setMessages(prev => [r.data, ...prev.filter(m => m.id !== r.data.id)]);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CHAT_CLOSED') {
        loadConversation();
      }
      setSendError(e instanceof ApiError && e.code === 'CONTACT_INFO_NOT_ALLOWED' ? `${e.message}.` : errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const name = conv?.other?.displayName ?? route.params.title ?? 'Chat';
  const taskId = conv?.task?.id;

  if (!conv) {
    return (
      <Screen>
        <TopBar title={name} onBack={() => navigation.goBack()} />
        {error ? (
          <View style={{ padding: 20 }}>
            <ErrorState error={error} onRetry={error instanceof ApiError && error.status === 404 ? undefined : loadConversation} />
          </View>
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar
        title={name}
        titleSize={17}
        onBack={() => navigation.goBack()}
        right={taskId ? <IconButton icon="jobs" label="Open the job" color={C.blue} onPress={() => navigation.navigate('JobDetail', { taskId })} /> : undefined}
      />
      <KeyboardView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 6 }}>
          <Avatar initials={personInitials(conv.other ?? undefined)} image={conv.other?.avatar} size={30} radius={10} ring={false} />
          <T w={700} size={13} color={C.orangeDeep} style={{ flex: 1 }} numberOfLines={1}>
            {conv.task?.title ?? 'Job'}
          </T>
        </View>

        <FlatList
          inverted
          data={messages}
          keyExtractor={m => m.id}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.3}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingVertical: 12, flexGrow: 1 }}
          ListFooterComponent={loadingOlder ? <ActivityIndicator color={C.blue} style={{ marginVertical: 10 }} /> : undefined}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, transform: [{ scaleY: -1 }] }}>
              <T w={700} size={14} center color={C.muted}>
                Say g’day to {conv.other?.firstName ?? name} about this job.
              </T>
            </View>
          }
          renderItem={({ item }) => <Bubble m={item} />}
        />

        {conv.canSend && !conv.contactAllowed ? (
          <T size={11.5} color={C.muted} center style={{ paddingHorizontal: 24, paddingBottom: 6 }}>
            For your safety, phone numbers, emails and links can be shared once the job is booked.
          </T>
        ) : null}

        {conv.canSend ? (
          <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 10, gap: 6, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: 'rgba(255,255,255,0.92)' }}>
            {sendError ? (
              <T w={600} size={12} color="#B42318" style={{ paddingHorizontal: 6 }}>
                {sendError}
              </T>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <TextInput
                value={text}
                onChangeText={v => {
                  setText(v);
                  if (sendError) setSendError(undefined);
                }}
                placeholder="Write a message"
                placeholderTextColor={C.placeholder}
                multiline
                maxLength={maxLen}
                accessibilityLabel="Message"
                style={{
                  flex: 1,
                  minHeight: 44,
                  maxHeight: 120,
                  paddingHorizontal: 14,
                  paddingTop: 11,
                  paddingBottom: 11,
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor: C.borderStrong,
                  backgroundColor: C.white,
                  fontFamily: F[500],
                  fontSize: 15,
                  color: C.ink,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send"
                disabled={!text.trim() || sending}
                onPress={send}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: text.trim() ? C.blue : C.blueSoft2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {sending ? <ActivityIndicator color={C.white} /> : <Icon name="send" size={18} color={C.white} />}
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.border }}>
            <T w={600} size={13} color={C.muted} center>
              This chat is closed because the quote or job is no longer active.
            </T>
          </View>
        )}
      </KeyboardView>
    </Screen>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  return (
    <View style={{ alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
      <View
        style={{
          maxWidth: '80%',
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 18,
          borderBottomRightRadius: m.mine ? 6 : 18,
          borderBottomLeftRadius: m.mine ? 18 : 6,
          backgroundColor: m.mine ? C.blue : C.white,
          borderWidth: m.mine ? 0 : 1,
          borderColor: C.border,
        }}>
        <T size={15} lh={1.35} color={m.mine ? C.white : C.ink} selectable>
          {m.text}
        </T>
        <T w={600} size={10.5} color={m.mine ? 'rgba(255,255,255,0.75)' : C.muted} style={{ alignSelf: 'flex-end', marginTop: 2 }}>
          {clockTime(m.createdAt)}
        </T>
      </View>
    </View>
  );
}
