import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardEvent, LayoutAnimation, Platform, StyleProp, View, ViewStyle } from 'react-native';

/**
 * Keeps its content (e.g. a message composer or a footer button) above the keyboard.
 *
 * The app draws edge-to-edge, so on Android 15+ the window no longer shrinks for the keyboard
 * (adjustResize is ignored) and the stock KeyboardAvoidingView mis-measures under a top bar.
 * This measures where this view's bottom is on screen and pads by exactly the part the keyboard covers.
 */
export function KeyboardView({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [pad, setPad] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const onShow = (e: KeyboardEvent) => {
      const keyboardTop = e.endCoordinates.screenY;
      ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        // h includes the current padding; the content's real bottom is the same either way.
        const bottom = y + h;
        const next = Math.max(0, Math.round(bottom - keyboardTop));
        if (ios && e.duration) LayoutAnimation.configureNext(LayoutAnimation.create(e.duration, LayoutAnimation.Types.keyboard, LayoutAnimation.Properties.opacity));
        setPad(next);
      });
    };
    const onHide = (e?: KeyboardEvent) => {
      if (ios && e?.duration) LayoutAnimation.configureNext(LayoutAnimation.create(e.duration, LayoutAnimation.Types.keyboard, LayoutAnimation.Properties.opacity));
      setPad(0);
    };
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', onShow),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', onHide),
      // The keyboard can change height (emoji panel, suggestions bar); Android re-sends keyboardDidShow for that.
      ...(ios ? [Keyboard.addListener('keyboardWillChangeFrame', onShow)] : []),
    ];
    return () => subs.forEach(s => s.remove());
  }, []);

  return (
    <View ref={ref} style={[{ flex: 1, paddingBottom: pad }, style]}>
      {children}
    </View>
  );
}
