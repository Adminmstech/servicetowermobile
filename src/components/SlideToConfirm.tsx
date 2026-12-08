import React, { useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, PanResponder, View } from 'react-native';
import { C, blueShadow } from '../theme';
import { Icon } from './Icon';
import { T } from './ui';

const KNOB = 50;
const PAD = 6;

/**
 * "Slide to book" control. Also confirms via the accessibility "activate" action.
 * If `onConfirm` returns a promise, the knob stays at the end while it runs and springs back if it rejects
 * or resolves `false`.
 */
export function SlideToConfirm({ label, onConfirm, busy }: { label: string; onConfirm: () => unknown; busy?: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const max = Math.max(0, width - KNOB - PAD * 2);
  const maxRef = useRef(0);
  maxRef.current = max;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const confirmRef = useRef(onConfirm);
  confirmRef.current = onConfirm;

  const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
  const run = () => {
    let r: unknown;
    try {
      r = confirmRef.current();
    } catch {
      return back();
    }
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      (r as Promise<unknown>).then(ok => ok === false && back(), back);
    } else if (r === false) back();
  };
  const runRef = useRef(run);
  runRef.current = run;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !busyRef.current,
      onMoveShouldSetPanResponder: () => !busyRef.current,
      onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(0, g.dx), maxRef.current)),
      onPanResponderRelease: (_, g) => {
        if (g.dx > maxRef.current * 0.8) {
          Animated.timing(x, { toValue: maxRef.current, duration: 120, useNativeDriver: true }).start(() => runRef.current());
        } else {
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    }),
  ).current;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${label}. Slide right or double tap to confirm`}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => !busy && run()}
      accessibilityState={{ busy: !!busy }}
      style={[{ height: 62, borderRadius: 20, backgroundColor: C.blue, justifyContent: 'center', alignItems: 'center', paddingLeft: 44 }, blueShadow]}>
      <T w={700} size={15} color={C.white}>
        {label}
      </T>
      <Animated.View
        {...pan.panHandlers}
        style={{
          position: 'absolute',
          left: PAD,
          top: PAD,
          width: KNOB,
          height: KNOB,
          borderRadius: 16,
          backgroundColor: C.orange,
          borderWidth: 1,
          borderColor: '#D9740F',
          boxShadow: '0 4px 10px rgba(14,27,42,0.25)',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: x }],
        }}>
        <Icon name="doubleChevron" size={22} strokeWidth={2.4} color={C.onOrange} />
      </Animated.View>
    </View>
  );
}
