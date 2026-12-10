import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../components/Icon';
import { PressCard, Screen, Segmented, T, TopBar } from '../components/ui';
import { EmptyState, ErrorState, LoadingState } from '../components/states';
import { ListFooter, refreshControl } from '../components/jobs';
import { usePaginated, useRefreshOnFocus } from '../api/hooks';
import { adminApi } from '../api/services';
import { RootProps } from '../navigation/types';
import { timeAgo } from '../utils/format';

type Tab = 'identity' | 'licences' | 'abn';
type Row = { key: string; userId: string; name: string; title: string; sub?: string; submittedAt: string };

/** Admin: tradies' ID checks, licences and ABNs waiting for review (oldest first). */
export function AdminVerificationsScreen({ navigation }: RootProps<'AdminVerifications'>) {
  const [tab, setTab] = useState<Tab>('identity');
  const list = usePaginated<Row>(
    async cursor => {
      if (tab === 'identity') {
        const r = await adminApi.pendingIdentity(cursor);
        return { ...r, data: (r.data ?? []).map(d => ({ key: d.userId, userId: d.userId, name: d.name ?? 'Tradie', title: 'ID check', sub: docLabel(d.documentType), submittedAt: d.submittedAt })) };
      }
      if (tab === 'licences') {
        const r = await adminApi.pendingLicences(cursor);
        return {
          ...r,
          data: (r.data ?? []).map(d => ({
            key: d.licenceId,
            userId: d.userId,
            name: d.name ?? 'Tradie',
            title: d.type,
            sub: [d.issuer, d.region, d.categories?.join(', ')].filter(Boolean).join(' · '),
            submittedAt: d.submittedAt,
          })),
        };
      }
      const r = await adminApi.pendingAbn(cursor);
      return { ...r, data: (r.data ?? []).map(d => ({ key: d.userId, userId: d.userId, name: d.name ?? 'Tradie', title: `ABN ${d.abn}`, sub: d.businessName ?? undefined, submittedAt: d.submittedAt })) };
    },
    [tab],
  );
  useRefreshOnFocus(list.refresh);

  return (
    <Screen>
      <TopBar title="Verifications" titleSize={18} onBack={() => navigation.goBack()} />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        height={38}
        style={{ marginHorizontal: 20, marginBottom: 8 }}
        options={[
          { id: 'identity', label: 'ID checks' },
          { id: 'licences', label: 'Licences' },
          { id: 'abn', label: 'ABN' },
        ]}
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
          keyExtractor={r => r.key}
          refreshControl={refreshControl(list.refreshing, list.refresh)}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon="check" title="All caught up" body="Nothing is waiting for review." />}
          ListFooterComponent={<ListFooter loadingMore={list.loadingMore} />}
          renderItem={({ item }) => (
            <PressCard
              radius={18}
              label={`${item.name}, ${item.title}`}
              onPress={() => navigation.navigate('AdminReview', { userId: item.userId, name: item.name })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T w={800} size={15}>
                  {item.name}
                </T>
                <T w={700} size={13} color={C.blue}>
                  {item.title}
                </T>
                {item.sub ? (
                  <T size={12} color={C.muted} numberOfLines={1}>
                    {item.sub}
                  </T>
                ) : null}
                <T size={11} color={C.muted}>
                  Sent {timeAgo(item.submittedAt)}
                </T>
              </View>
              <Icon name="chevron" size={18} color={C.muted} />
            </PressCard>
          )}
        />
      )}
    </Screen>
  );
}

export function docLabel(t?: string | null) {
  if (!t) return 'Document';
  return t.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
}
