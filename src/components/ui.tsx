import React from 'react';
import {
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, Weight, blueShadow, glass, orangeShadow } from '../theme';
import { Icon, IconName } from './Icon';
import { imageUri } from '../utils/image';

/* ---------- Text ---------- */

type TProps = TextProps & {
  w?: Weight;
  size?: number;
  color?: string;
  /** line-height as a multiple of size */
  lh?: number;
  /** letter-spacing in em, like the CSS in the design */
  ls?: number;
  center?: boolean;
};

export function T({ w = 500, size = 14, color = C.ink, lh, ls, center, style, ...rest }: TProps) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: F[w],
          fontSize: size,
          color,
          lineHeight: lh ? Math.round(size * lh) : undefined,
          letterSpacing: ls != null ? ls * size : undefined,
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    />
  );
}

/* ---------- Background + screen ---------- */

export function GradientBg() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id="g1" cx="0%" cy="0%" fx="0%" fy="0%" rx="120%" ry="55%">
          <Stop offset="0" stopColor={C.blue} stopOpacity={0.3} />
          <Stop offset="0.6" stopColor={C.blue} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="g2" cx="100%" cy="38%" fx="100%" fy="38%" rx="90%" ry="45%">
          <Stop offset="0" stopColor={C.orange} stopOpacity={0.3} />
          <Stop offset="0.62" stopColor={C.orange} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="g3" cx="0%" cy="100%" fx="0%" fy="100%" rx="110%" ry="50%">
          <Stop offset="0" stopColor={C.blue} stopOpacity={0.2} />
          <Stop offset="0.62" stopColor={C.blue} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={C.canvas} />
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#g1)" />
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#g2)" />
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#g3)" />
    </Svg>
  );
}

export function Screen({
  children,
  bottomInset = true,
  topInset = true,
  style,
}: {
  children: React.ReactNode;
  bottomInset?: boolean;
  topInset?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.fill}>
      <GradientBg />
      <View style={[s.fill, { paddingTop: topInset ? insets.top : 0, paddingBottom: bottomInset ? insets.bottom : 0 }, style]}>
        {children}
      </View>
    </View>
  );
}

/* ---------- Containers ---------- */

export function Glass({
  children,
  radius = 22,
  style,
}: {
  children?: React.ReactNode;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[glass, { borderRadius: radius }, style]}>{children}</View>;
}

/** Sticky bottom action bar (frosted). */
export function FooterBar({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          gap: 10,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 16 + insets.bottom,
          backgroundColor: 'rgba(255,255,255,0.86)',
          borderTopWidth: 1,
          borderTopColor: C.border,
          boxShadow: '0 -8px 24px rgba(14,27,42,0.07)',
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/** Glass card that can be tapped – shrinks slightly while pressed. */
export function PressCard({
  children,
  onPress,
  radius = 22,
  style,
  label,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => [
        glass,
        { borderRadius: radius },
        pressed && { transform: [{ scale: 0.98 }], borderColor: C.borderStrong },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
      <T w={800} size={16} accessibilityRole="header">
        {title}
      </T>
      {action ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={10}>
          <T w={700} size={13} color={C.blue}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Border colour that goes with a given solid fill. */
const edgeFor = (bg?: string) =>
  bg === C.orange ? '#D9740F' : bg === C.blue ? C.blueDeep : bg === C.orangeTint ? C.orangeBorder : C.border;

/* ---------- Buttons ---------- */

export function IconButton({
  icon,
  onPress,
  label,
  color = C.ink,
  bg,
  size = 44,
  radius = 16,
  children,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  color?: string;
  bg?: string;
  size?: number;
  radius?: number;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        bg ? { backgroundColor: bg, borderWidth: 1, borderColor: edgeFor(bg) } : glass,
        { width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
        pressed && { transform: [{ scale: 0.94 }], opacity: 0.9 },
      ]}>
      <Icon name={icon} color={color} size={20} strokeWidth={2.1} />
      {children}
    </Pressable>
  );
}

type BtnVariant = 'blue' | 'orange' | 'soft' | 'glass';

export function Button({
  label,
  onPress,
  variant = 'blue',
  icon,
  iconLeft,
  height = 54,
  radius = 18,
  size = 16,
  style,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  iconLeft?: IconName;
  height?: number;
  radius?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const v = {
    blue: { bg: C.blue, fg: C.white, extra: blueShadow },
    orange: { bg: C.orange, fg: C.onOrange, extra: orangeShadow },
    soft: { bg: C.blueSoft, fg: C.blue, extra: { borderWidth: 1, borderColor: C.border } },
    glass: { bg: 'rgba(255,255,255,0.8)', fg: C.blue, extra: { borderWidth: 1, borderColor: C.borderStrong } },
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius,
          backgroundColor: v.bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: 14,
          opacity: disabled ? 0.5 : 1,
        },
        v.extra,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
        style,
      ]}>
      {iconLeft && <Icon name={iconLeft} color={v.fg} size={18} strokeWidth={2.2} />}
      <T w={variant === 'orange' ? 800 : 700} size={size} color={v.fg}>
        {label}
      </T>
      {icon && <Icon name={icon} color={v.fg} size={18} strokeWidth={2.2} />}
    </Pressable>
  );
}

/* ---------- Header pieces ---------- */

export function TopBar({
  title,
  onBack,
  right,
  titleSize = 16,
}: {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  titleSize?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 }}>
      {onBack && <IconButton icon="back" label="Back" onPress={onBack} />}
      <T w={800} size={titleSize} style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </T>
      {right}
    </View>
  );
}

export function Pill({
  label,
  bg = C.orangeTint,
  color = C.orangeText,
  size = 12,
  w = 800,
  border,
  style,
}: {
  label: string;
  bg?: string;
  color?: string;
  size?: number;
  w?: Weight;
  /** Outer border colour; defaults to one that suits the fill. Pass 'none' to drop it. */
  border?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const edge = border === 'none' ? 'transparent' : border ?? edgeFor(bg);
  return (
    <View
      style={[
        { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: bg, borderWidth: 1, borderColor: edge },
        style,
      ]}>
      <T w={w} size={size} color={color}>
        {label}
      </T>
    </View>
  );
}

const STEP_LABELS = ['Title & date', 'Location', 'Details', 'Budget'];

export function StepProgress({ active }: { active: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 20 }}>
      {STEP_LABELS.map((label, i) => (
        <View key={label} style={{ flex: 1, gap: 6 }}>
          <View
            style={{
              height: 5,
              borderRadius: 3,
              backgroundColor: i > active ? C.blueSoft2 : i === active && active === 3 ? C.orange : C.blue,
            }}
          />
          <T w={i === active ? 800 : 600} size={11} color={i === active ? C.blue : C.muted}>
            {label}
          </T>
        </View>
      ))}
    </View>
  );
}

/* ---------- Inputs ---------- */

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  height = 40,
  radius = 16,
  pill,
  style,
}: {
  options: { id: K; label: string }[];
  value: K;
  onChange: (id: K) => void;
  height?: number;
  radius?: number;
  /** white-pill variant used on Welcome */
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        pill ? { backgroundColor: 'rgba(10,77,140,0.08)', borderWidth: 1, borderColor: C.border } : glass,
        { flexDirection: 'row', gap: 4, padding: 4, borderRadius: pill ? 999 : radius },
        style,
      ]}>
      {options.map(o => {
        const on = o.id === value;
        const bg = on ? (pill ? C.white : C.blue) : 'transparent';
        const fg = on ? (pill ? C.blue : C.white) : pill ? C.muted : C.ink;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[
              { flex: 1, height, borderRadius: pill ? 999 : radius - 4, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
              on && pill ? { borderWidth: 1, borderColor: C.border, boxShadow: '0 2px 8px rgba(14,27,42,0.12)' } : null,
              on && !pill ? { borderWidth: 1, borderColor: C.blueDeep, boxShadow: '0 4px 10px rgba(10,77,140,0.25)' } : null,
            ]}>
            <T w={700} size={pill ? 14 : 13} color={fg}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  right,
  focused,
  containerStyle,
  inputStyle,
  ...input
}: TextInputProps & {
  label: string;
  right?: string;
  focused?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps['style'];
}) {
  return (
    <View
      style={[
        {
          gap: 2,
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 16,
          backgroundColor: C.white,
          borderWidth: focused ? 1.5 : 1,
          borderColor: focused ? C.blue : C.line,
        },
        focused ? { boxShadow: '0 0 0 4px rgba(10,77,140,0.12)' } : null,
        containerStyle,
      ]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T w={700} size={11} color={C.muted}>
          {label}
        </T>
        {right ? (
          <T w={700} size={11} color={C.muted}>
            {right}
          </T>
        ) : null}
      </View>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.placeholder}
        {...input}
        style={[{ padding: 0, fontFamily: F[600], fontSize: 15, color: C.ink }, inputStyle]}
      />
    </View>
  );
}

/* ---------- Avatars & badges ---------- */

export function Avatar({
  initials,
  image,
  size = 44,
  radius,
  bg = C.blue,
  color = C.white,
  verified,
  online,
  ring = true,
}: {
  initials: string;
  /** API avatar (`{ small, large }` or a URL); initials show when there's none. */
  image?: unknown;
  size?: number;
  radius?: number;
  bg?: string;
  color?: string;
  verified?: boolean;
  online?: boolean;
  /** White ring + soft outer edge so the avatar lifts off cards. */
  ring?: boolean;
}) {
  const badge = Math.round(size * 0.38);
  const uri = imageUri(image, size > 64 ? 'large' : 'small');
  const outer = radius ?? size / 2;
  const inner = Math.max(0, outer - (ring ? 2 : 0));
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: outer,
          // With a photo, no coloured tile shows around it.
          backgroundColor: uri ? C.white : bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        ring && { borderWidth: 2, borderColor: C.white, boxShadow: `0 0 0 1px ${C.border}, 0 6px 14px rgba(10,77,140,0.18)` },
      ]}>
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%', borderRadius: inner }} />
      ) : (
        <T w={800} size={Math.round(size * 0.33)} color={color}>
          {initials}
        </T>
      )}
      {verified && (
        <View style={{ position: 'absolute', right: -5, bottom: -5 }} accessibilityLabel="Verified">
          <Svg width={badge} height={badge} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="10" fill={C.orange} stroke={C.white} strokeWidth={2.5} />
            <Path d="M8 12.5l2.5 2.5L16 9.5" fill="none" stroke={C.onOrange} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      )}
      {online && (
        <View
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: C.green,
            borderWidth: 2,
            borderColor: C.white,
          }}
        />
      )}
    </View>
  );
}

export function IconTile({
  icon,
  size = 42,
  radius = 14,
  bg = C.orangeTint,
  color = C.orangeDeep,
  iconSize = 20,
}: {
  icon: IconName;
  size?: number;
  radius?: number;
  bg?: string;
  color?: string;
  iconSize?: number;
}) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: bg, borderWidth: 1, borderColor: edgeFor(bg), alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} color={color} size={iconSize} strokeWidth={1.9} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
});
