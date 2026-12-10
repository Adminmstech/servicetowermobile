/** Pieces shared by the job, quote and feed screens. Everything is rendered from API labels. */
import React from 'react';
import { RefreshControl, View } from 'react-native';
import { C } from '../theme';
import { Icon } from './Icon';
import { IconTile, Pill, PressCard, T } from './ui';
import { categoryIcon } from './states';
import type { Progress, TaskSummary } from '../api/types';

export const personInitials = (p?: { displayName?: string; initials?: string } | null) =>
  p?.initials ||
  (p?.displayName ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(s => s[0]?.toUpperCase())
    .join('') ||
  '?';

/** Suburb only – never a street address or coordinates. */
export const suburbOf = (t?: Partial<TaskSummary> | null) => t?.place?.suburb ?? t?.place?.label ?? '';

export const distanceLabel = (km?: number | null) =>
  typeof km === 'number' ? (km < 1 ? '<1 km away' : `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`) : '';

/** The booked slot once there is one, otherwise the requested schedule. */
export const whenOf = (t: TaskSummary) => t.booking?.slot?.label ?? t.schedule?.label ?? '';

export const taskMeta = (t: TaskSummary) => [t.category?.name, whenOf(t), suburbOf(t), distanceLabel(t.distanceKm)].filter(Boolean).join(' · ');

export function refreshControl(refreshing: boolean, onRefresh: () => void) {
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.blue]} tintColor={C.blue} />;
}

export function ProgressSteps({ progress }: { progress?: Progress }) {
  const steps = progress?.steps ?? [];
  if (!steps.length) return null;
  const firstOpen = steps.findIndex(s => !s.done);
  return (
    <View>
      {steps.map((st, i) => {
        const last = i === steps.length - 1;
        const current = i === firstOpen;
        return (
          <View key={`${st.title}-${i}`} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 24 }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: st.done ? C.blue : C.white,
                  borderWidth: 2,
                  borderColor: st.done ? C.blue : current ? C.orange : C.blueSoft2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {st.done && <Icon name="check" size={12} strokeWidth={3.4} color={C.white} />}
              </View>
              {!last && <View style={{ width: 2, flex: 1, minHeight: 14, backgroundColor: st.done ? C.blue : C.blueSoft2 }} />}
            </View>
            <View style={{ flex: 1, gap: 1, paddingBottom: 10 }}>
              <T w={800} size={13} color={st.done ? C.ink : current ? C.orangeDeep : C.muted}>
                {st.title}
              </T>
              {st.subtitle ? (
                <T size={12} color={C.muted}>
                  {st.subtitle}
                </T>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function TaskRow({ task, onPress, right }: { task: TaskSummary; onPress?: () => void; right?: React.ReactNode }) {
  const badge = task.badge;
  return (
    <PressCard
      onPress={onPress}
      radius={20}
      label={[task.title, badge?.label].filter(Boolean).join(', ')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
      <IconTile icon={categoryIcon(task.category)} size={40} radius={13} bg={C.blueSoft} color={C.blue} iconSize={19} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w={800} size={14} numberOfLines={2}>
          {task.title}
        </T>
        <T size={12} color={C.muted} numberOfLines={2}>
          {taskMeta(task)}
        </T>
      </View>
      {right ??
        (badge?.label ? (
          <Pill label={badge.label} size={11} bg={badge.highlight ? C.orange : C.blueSoft} color={badge.highlight ? C.onOrange : C.blue} />
        ) : null)}
    </PressCard>
  );
}

export function ListFooter({ loadingMore }: { loadingMore: boolean }) {
  if (!loadingMore) return null;
  return (
    <T w={600} size={12} color={C.muted} center style={{ paddingVertical: 12 }}>
      Loading more…
    </T>
  );
}
