import React from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { Icon } from './Icon';
import { T } from './ui';

/** Full-screen view of one image. Tap anywhere or the close button to dismiss. */
export function PhotoViewer({ uri, caption, onClose }: { uri?: string; caption?: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Close photo" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(6,14,24,0.94)', justifyContent: 'center' }}>
        {uri ? <Image source={{ uri }} resizeMode="contain" accessibilityLabel={caption ?? 'Photo'} style={{ width: '100%', height: '80%' }} /> : null}
        {caption ? (
          <T size={14} color={C.white} center style={{ paddingHorizontal: 24, marginTop: 12 }}>
            {caption}
          </T>
        ) : null}
        <View
          style={{
            position: 'absolute',
            top: insets.top + 12,
            right: 16,
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: 'rgba(255,255,255,0.16)',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="close" size={20} color={C.white} />
        </View>
      </Pressable>
    </Modal>
  );
}
