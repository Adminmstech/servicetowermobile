import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { C } from '../theme';
import { Icon, IconName, ICONS } from './Icon';
import { Button, Glass, IconTile, T } from './ui';
import { ApiError } from '../api/client';
import type { Category } from '../api/types';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: 12 }} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={C.blue} />
      <T w={600} size={13} color={C.muted}>
        {label}
      </T>
    </View>
  );
}

export function ErrorState({ error, onRetry, compact }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  const offline = error instanceof ApiError && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT');
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
  return (
    <Glass radius={22} style={{ alignItems: 'center', gap: 10, padding: compact ? 16 : 24, margin: compact ? 0 : 4 }}>
      <IconTile icon={offline ? 'info' : 'info'} size={46} radius={16} />
      <T w={800} size={16} center>
        {offline ? 'You’re offline' : 'Couldn’t load this'}
      </T>
      <T size={13} lh={1.45} color={C.muted} center>
        {message}
      </T>
      {onRetry && <Button label="Try again" variant="soft" height={44} radius={14} size={14} onPress={onRetry} style={{ alignSelf: 'stretch' }} />}
    </Glass>
  );
}

export function EmptyState({ icon = 'jobs', title, body, action }: { icon?: IconName; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Glass radius={22} style={{ alignItems: 'center', gap: 10, padding: 24 }}>
      <IconTile icon={icon} size={46} radius={16} bg={C.blueSoft} color={C.blue} />
      <T w={800} size={16} center>
        {title}
      </T>
      {body ? (
        <T size={13} lh={1.45} color={C.muted} center>
          {body}
        </T>
      ) : null}
      {action}
    </Glass>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }} accessibilityLiveRegion="polite">
      <Icon name="info" size={14} color="#B42318" />
      <T w={600} size={12} color="#B42318" style={{ flex: 1 }}>
        {message}
      </T>
    </View>
  );
}

/** Best-effort map from a category's `icon` / slug / name to one of our stroke icons. */
export function categoryIcon(c?: Partial<Category> | null): IconName {
  if (!c) return 'wrench';
  const hay = [c.icon, c.slug, c.name].filter(Boolean).join(' ').toLowerCase();
  if (c.icon && c.icon in ICONS) return c.icon as IconName;
  const rules: [RegExp, IconName][] = [
    [/plumb|drain|tap|water/, 'plumbing'],
    [/electr|power|light|spark/, 'electrical'],
    [/reno|build|handy/, 'renovation'],
    [/carpent|wood|joiner|deck/, 'carpentry'],
    [/paint/, 'painting'],
    [/roof|gutter/, 'roofing'],
    [/tile|tiling|grout/, 'tiling'],
    [/air|hvac|cool|heat/, 'aircon'],
  ];
  return rules.find(([re]) => re.test(hay))?.[1] ?? 'wrench';
}
