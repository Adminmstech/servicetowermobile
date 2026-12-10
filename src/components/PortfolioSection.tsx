import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { C } from '../theme';
import { Icon } from './Icon';
import { T } from './ui';
import { PhotoViewer } from './PhotoViewer';
import { errorMessage } from '../api/client';
import { ImageType, taskerApi, uploadImage } from '../api/services';
import type { ImageSet } from '../api/types';
import { imageUri } from '../utils/image';

const SIZE = 84;

/**
 * Portfolio photos on the tradie profile. Adding and removing save straight away (they don't wait for
 * "Save profile"). `onChange` receives the new list.
 */
export function PortfolioSection({ images, max, onChange }: { images: ImageSet[]; max: number; onChange: (next: ImageSet[]) => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ImageSet | null>(null);

  /** The server's reply to add/remove varies (profile or image); fall back to re-reading the profile. */
  const latest = async (reply: unknown, added?: boolean): Promise<ImageSet[]> => {
    const r = reply as { portfolio?: ImageSet[]; small?: string } | null;
    if (r && Array.isArray(r.portfolio)) return r.portfolio;
    if (added && r?.small) return [...images, r as ImageSet];
    return (await taskerApi.profile()).data?.portfolio ?? images;
  };

  const add = async () => {
    const res = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
      maxWidth: 2000,
      maxHeight: 2000,
      // iOS: JPEG instead of HEIC.
      assetRepresentationMode: 'compatible',
    });
    const a = res.assets?.[0];
    if (!a?.uri) return;
    const type: ImageType = a.type === 'image/png' || a.type === 'image/webp' ? a.type : 'image/jpeg';
    setProgress(0);
    try {
      const key = await uploadImage(() => taskerApi.portfolioUploadUrl(type), { uri: a.uri, type, size: a.fileSize }, setProgress);
      const r = await taskerApi.addPortfolio(key);
      onChange(await latest(r.data, true));
    } catch (e) {
      Alert.alert('Couldn’t add the photo', errorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  const remove = (img: ImageSet) => {
    if (!img.id) return;
    Alert.alert('Remove this photo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setRemoving(img.id!);
          try {
            const r = await taskerApi.removePortfolio(img.id!);
            const next = await latest(r.data);
            onChange(next.some(x => x.id === img.id) ? next.filter(x => x.id !== img.id) : next);
          } catch (e) {
            Alert.alert('Couldn’t remove the photo', errorMessage(e));
          } finally {
            setRemoving(null);
          }
        },
      },
    ]);
  };

  return (
    <View style={{ gap: 8 }}>
      <T size={13} color={C.muted}>
        Show customers your best work ({images.length}/{max}).
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {images.map((img, i) => (
          <View key={img.id ?? i} style={{ width: SIZE, height: SIZE }}>
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={img.caption ?? `Portfolio photo ${i + 1}`} onPress={() => setViewing(img)}>
              <Image source={{ uri: imageUri(img) }} style={{ width: SIZE, height: SIZE, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.blueSoft }} />
              {removing === img.id && (
                <View style={{ position: 'absolute', inset: 0, borderRadius: 16, backgroundColor: 'rgba(14,27,42,0.45)', alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator color={C.white} />
                </View>
              )}
            </Pressable>
            {img.id && removing !== img.id ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => remove(img)}
                hitSlop={8}
                style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.white, borderWidth: 1, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={12} strokeWidth={2.6} color={C.ink} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {images.length < max && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a portfolio photo"
            disabled={progress !== null}
            onPress={add}
            style={{ width: SIZE, height: SIZE, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.blue, backgroundColor: 'rgba(10,77,140,0.05)', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {progress === null ? (
              <>
                <Icon name="camera" size={20} color={C.blue} />
                <T w={700} size={11} color={C.blue}>
                  Add photo
                </T>
              </>
            ) : progress > 0 ? (
              <T w={800} size={13} color={C.blue}>
                {Math.round(progress * 100)}%
              </T>
            ) : (
              <ActivityIndicator color={C.blue} />
            )}
          </Pressable>
        )}
      </View>
      <PhotoViewer uri={viewing ? imageUri(viewing, 'large') : undefined} caption={viewing?.caption} onClose={() => setViewing(null)} />
    </View>
  );
}
