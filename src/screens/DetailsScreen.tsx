import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { launchImageLibrary } from 'react-native-image-picker';
import { C, F, glass } from '../theme';
import { Icon } from '../components/Icon';
import {
  Button,
  Field,
  FooterBar,
  Glass,
  Pill,
  Screen,
  StepProgress,
  T,
  TopBar,
} from '../components/ui';
import { FieldError } from '../components/states';
import { KeyboardView } from '../components/KeyboardView';
import { ImageType, tasksApi, uploadImage } from '../api/services';
import { errorMessage } from '../api/client';
import { DraftPhoto, useApp } from '../state/AppState';
import { uuid } from '../utils/uuid';
import { RootProps } from '../navigation/types';

const MAX_PHOTOS = 10;
const DESC_MIN = 10;
const DESC_MAX = 5000;
const ALLOWED: ImageType[] = ['image/jpeg', 'image/png', 'image/webp'];

export function DetailsScreen({ navigation, route }: RootProps<'Details'>) {
  const { user, draft, setDraft, config } = useApp();
  // Photo uploads are behind a feature flag.
  const uploadsOn = !!config.features?.uploads;
  const maxPhotos = config.limits?.taskPhotos ?? MAX_PHOTOS;
  const [touched, setTouched] = useState(false);
  const serverErrors = route.params?.errors ?? {};

  const setPhoto = (localId: string, patch: Partial<DraftPhoto>) =>
    setDraft(prev => ({
      photos: prev.photos.map(p =>
        p.localId === localId ? { ...p, ...patch } : p,
      ),
    }));

  const upload = async (p: { localId: string; uri: string; type: ImageType; size?: number }) => {
    setPhoto(p.localId, { status: 'uploading', progress: 0, error: undefined });
    try {
      const key = await uploadImage(
        () => tasksApi.photoUploadUrl(p.type),
        { uri: p.uri, type: p.type, size: p.size, name: `${p.localId}.${p.type.split('/')[1]}` },
        progress => setPhoto(p.localId, { progress }),
      );
      setPhoto(p.localId, { status: 'done', key, progress: 1 });
    } catch (e) {
      setPhoto(p.localId, { status: 'error', error: errorMessage(e) });
    }
  };

  const addPhotos = async () => {
    const room = maxPhotos - draft.photos.length;
    if (room <= 0) return;
    const res = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: room,
      quality: 0.8,
      maxWidth: 2000,
      maxHeight: 2000,
      // iOS: hand back JPEG instead of HEIC (uploads accept jpeg/png/webp only).
      assetRepresentationMode: 'compatible',
    });
    const picked = (res.assets ?? [])
      .filter(a => a.uri)
      .slice(0, room)
      .map(a => ({
        localId: uuid(),
        uri: a.uri!,
        size: a.fileSize,
        type: (ALLOWED.includes(a.type as ImageType)
          ? a.type
          : 'image/jpeg') as ImageType,
      }));
    if (!picked.length) return;
    setDraft(prev => ({
      photos: [
        ...prev.photos,
        ...picked.map(p => ({
          localId: p.localId,
          uri: p.uri,
          status: 'uploading' as const,
          type: p.type,
          size: p.size,
        })),
      ],
    }));
    picked.forEach(upload);
  };

  const retry = (p: DraftPhoto) =>
    upload({
      localId: p.localId,
      uri: p.uri,
      type: (p.type as ImageType) ?? 'image/jpeg',
      size: p.size,
    });
  const remove = (p: DraftPhoto) =>
    setDraft(prev => ({
      photos: prev.photos.filter(x => x.localId !== p.localId),
    }));

  const desc = draft.description.trim();
  const descMax = config.limits?.taskDescriptionLength ?? DESC_MAX;
  const errors = {
    place: !draft.place ? 'Choose the suburb where the job is.' : undefined,
    description:
      desc.length < DESC_MIN
        ? `Add a bit more detail (at least ${DESC_MIN} characters).`
        : undefined,
  };
  const show = (k: keyof typeof errors) =>
    serverErrors[k] ?? (touched ? errors[k] : undefined);
  const uploading = draft.photos.some(p => p.status === 'uploading');

  const next = () => {
    setTouched(true);
    if (errors.place || errors.description || uploading) return;
    navigation.setParams({ errors: undefined });
    navigation.navigate('Budget');
  };

  return (
    <Screen bottomInset={false}>
      <KeyboardView>
        <TopBar
          title="Post a job"
          onBack={() => navigation.goBack()}
          right={<Pill label={draft.place ? 'Step 3 of 4' : 'Step 2 of 4'} />}
        />
        <StepProgress active={draft.place ? 2 : 1} />
        <ScrollView
          contentContainerStyle={{
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 20,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <T w={800} size={25} lh={1.15} ls={-0.02} accessibilityRole="header">
            Where’s the job?
          </T>

          <MapCard
            label={draft.place?.label}
            onChange={() =>
              navigation.navigate('LocationPicker', { purpose: 'job' })
            }
          />
          <FieldError message={show('place')} />

          <View style={{ gap: 4 }}>
            <Field
              label="Street address (optional)"
              placeholder="e.g. 12 Smith St"
              value={draft.streetAddress}
              onChangeText={t => setDraft({ streetAddress: t })}
              containerStyle={{ borderRadius: 16 }}
            />
            <FieldError message={serverErrors.streetAddress} />
            <T size={11} color={C.muted}>
              Only shared with the tradie you book. Others just see the suburb.
            </T>
          </View>

          <Glass
            radius={18}
            style={{ gap: 4, paddingVertical: 10, paddingHorizontal: 14 }}
          >
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between' }}
            >
              <T w={700} size={11} color={C.muted}>
                Describe the job
              </T>
              <T w={600} size={11} color={C.muted}>
                {draft.description.length}/{descMax}
              </T>
            </View>
            <TextInput
              accessibilityLabel="Describe the job"
              multiline
              maxLength={descMax}
              value={draft.description}
              onChangeText={t => setDraft({ description: t })}
              placeholder="e.g. Kitchen mixer tap drips non-stop and the base leaks under the sink."
              placeholderTextColor={C.placeholder}
              textAlignVertical="top"
              style={{
                minHeight: 84,
                padding: 0,
                fontFamily: F[500],
                fontSize: 14,
                lineHeight: 20,
                color: C.ink,
              }}
            />
          </Glass>
          <FieldError message={show('description')} />
          <T size={11} color={C.muted}>
            Please don’t include phone numbers or emails – you can share contact
            details after booking.
          </T>

          {uploadsOn && (
            <View style={{ gap: 6 }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, alignItems: 'center' }}
              >
                {draft.photos.length < maxPhotos && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add photos"
                    onPress={addPhotos}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 16,
                      borderWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: C.orange,
                      backgroundColor: C.orangeTint,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon name="camera" size={22} color={C.orangeDeep} />
                  </Pressable>
                )}
                {draft.photos.map(p => (
                  <Thumb
                    key={p.localId}
                    photo={p}
                    onRetry={() => retry(p)}
                    onRemove={() => remove(p)}
                  />
                ))}
              </ScrollView>
              <T size={12} lh={1.4} color={C.muted}>
                {draft.photos.length
                  ? `${draft.photos.length}/${maxPhotos} photos`
                  : `Photos help tradies quote accurately (up to ${maxPhotos}).`}
              </T>
              <FieldError message={serverErrors.photoKeys ?? draft.photos.find(p => p.status === 'error')?.error} />
            </View>
          )}

          {user ? (
            <Glass
              radius={18}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 12,
                paddingHorizontal: 14,
              }}
            >
              <Icon name="profile" size={18} color={C.blue} />
              <T w={600} size={13} style={{ flex: 1 }} numberOfLines={1}>
                Posting as{' '}
                {[user.firstName, user.lastName].filter(Boolean).join(' ')}
                {user.email ? ` · ${user.email}` : ''}
              </T>
            </Glass>
          ) : null}
        </ScrollView>
        <FooterBar>
          <Button
            label="Back"
            variant="soft"
            size={15}
            style={{ width: 100 }}
            onPress={() => navigation.goBack()}
          />
          <Button
            label={uploading ? 'Uploading photos…' : 'Continue'}
            icon={uploading ? undefined : 'arrowRight'}
            disabled={uploading}
            style={{ flex: 1 }}
            onPress={next}
          />
        </FooterBar>
      </KeyboardView>
    </Screen>
  );
}

function Thumb({
  photo,
  onRetry,
  onRemove,
}: {
  photo: DraftPhoto;
  onRetry: () => void;
  onRemove: () => void;
}) {
  return (
    <View style={{ width: 64, height: 64 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          photo.status === 'error' ? 'Upload failed, tap to retry' : 'Photo'
        }
        onPress={photo.status === 'error' ? onRetry : undefined}
      >
        <Image
          source={{ uri: photo.uri }}
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: photo.status === 'error' ? '#B42318' : C.border,
          }}
        />
        {photo.status !== 'done' && (
          <View
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 16,
              backgroundColor: 'rgba(14,27,42,0.45)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {photo.status === 'uploading' ? (
              photo.progress ? (
                <T w={800} size={12} color={C.white} center>
                  {Math.round(photo.progress * 100)}%
                </T>
              ) : (
                <ActivityIndicator color={C.white} />
              )
            ) : (
              <T w={800} size={10} color={C.white} center>
                RETRY
              </T>
            )}
          </View>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove photo"
        onPress={onRemove}
        hitSlop={8}
        style={{
          position: 'absolute',
          top: -6,
          right: -6,
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: C.white,
          borderWidth: 1,
          borderColor: C.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="close" size={12} strokeWidth={2.6} color={C.ink} />
      </Pressable>
    </View>
  );
}

function MapCard({
  label,
  onChange,
}: {
  label?: string;
  onChange: () => void;
}) {
  // Stylised map from the design – no real coordinates are drawn.
  const grid = Array.from({ length: 16 }, (_, i) => i * 26);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        label ? `Job suburb ${label}. Change` : 'Choose job suburb'
      }
      onPress={onChange}
    >
      <View
        style={{
          height: 108,
          borderRadius: 22,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: C.borderStrong,
          backgroundColor: '#EAF1F9',
          boxShadow: '0 10px 28px rgba(14,27,42,0.08)',
        }}
      >
        {grid.map(x => (
          <View
            key={`v${x}`}
            style={{
              position: 'absolute',
              left: x,
              top: 0,
              bottom: 0,
              width: 1,
              backgroundColor: 'rgba(10,77,140,0.07)',
            }}
          />
        ))}
        {grid.slice(0, 5).map(y => (
          <View
            key={`h${y}`}
            style={{
              position: 'absolute',
              top: y,
              left: 0,
              right: 0,
              height: 1,
              backgroundColor: 'rgba(10,77,140,0.07)',
            }}
          />
        ))}
        <View
          style={{
            position: 'absolute',
            left: -20,
            top: 46,
            width: 600,
            height: 14,
            backgroundColor: C.white,
            transform: [{ rotate: '-8deg' }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 150,
            top: -20,
            width: 12,
            height: 160,
            backgroundColor: C.white,
            transform: [{ rotate: '12deg' }],
          }}
        />
        <View style={{ position: 'absolute', left: 160, top: 14 }}>
          <Svg width={38} height={38} viewBox="0 0 24 24">
            <Path
              fill={C.orange}
              d="M12 22s8-6.6 8-13a8 8 0 0 0-16 0c0 6.4 8 13 8 13z"
            />
            <Circle cx="12" cy="9" r="3" fill={C.white} />
          </Svg>
        </View>
        <View
          style={[
            glass,
            {
              position: 'absolute',
              left: 10,
              right: 10,
              bottom: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.85)',
            },
          ]}
        >
          <T
            w={700}
            size={13}
            style={{ flex: 1 }}
            numberOfLines={1}
            color={label ? C.ink : C.placeholder}
          >
            {label || 'Add a suburb or postcode'}
          </T>
          <T w={800} size={12} color={C.blue}>
            {label ? 'Change' : 'Choose'}
          </T>
        </View>
      </View>
    </Pressable>
  );
}
