import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, PermissionsAndroid, Platform, Pressable, TextInput, View } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { C, F, glass } from '../theme';
import { Icon } from '../components/Icon';
import { Glass, IconTile, Screen, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { errorMessage } from '../api/client';
import { searchApi } from '../api/services';
import type { Place } from '../api/types';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

const TITLES = { home: 'Your suburb', job: 'Where’s the job?', serviceArea: 'Your service area' } as const;

async function askLocationPermission() {
  if (Platform.OS !== 'android') return true;
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, {
    title: 'Use your location',
    message: 'TradeMate uses your location to find your suburb. It isn’t shared with other people.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

export function LocationPickerScreen({ navigation, route }: RootProps<'LocationPicker'>) {
  const { purpose } = route.params;
  const { setHomePlace, setDraft, setPickedServiceArea } = useApp();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setResults([]);
    setSearching(true);
    const t = setTimeout(() => {
      searchApi
        .places(term)
        .then(
          r => {
            setResults(Array.isArray(r.data) ? r.data : []);
            setError(undefined);
          },
          e => setError(errorMessage(e)),
        )
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const choose = async (place: Place) => {
    setError(undefined);
    if (purpose === 'job') setDraft({ place });
    else if (purpose === 'serviceArea') setPickedServiceArea(place);
    else {
      setSaving(true);
      try {
        await setHomePlace(place);
      } catch (e) {
        setSaving(false);
        return setError(errorMessage(e));
      }
      setSaving(false);
    }
    navigation.goBack();
  };

  const useMyLocation = async () => {
    setError(undefined);
    if (!(await askLocationPermission())) return setError('Location permission is off. Search for your suburb instead.');
    setLocating(true);
    Geolocation.getCurrentPosition(
      async pos => {
        try {
          const r = await searchApi.reverse(pos.coords.latitude, pos.coords.longitude);
          if (r.data) await choose(r.data);
          else setError('We couldn’t find a suburb at your location. Try searching instead.');
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setError('Couldn’t get your location. Try searching instead.');
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  };

  return (
    <Screen>
      <TopBar title={TITLES[purpose]} onBack={() => navigation.goBack()} />
      <View style={{ gap: 12, paddingHorizontal: 20, flex: 1 }}>
        <View style={[glass, { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.9)' }]}>
          <Icon name="search" color={C.muted} />
          <TextInput
            autoFocus
            accessibilityLabel="Suburb or postcode"
            placeholder="Suburb or postcode"
            placeholderTextColor={C.placeholder}
            value={q}
            onChangeText={setQ}
            style={{ flex: 1, padding: 0, fontFamily: F[500], fontSize: 15, color: C.ink }}
          />
          {(searching || saving) && <ActivityIndicator size="small" color={C.blue} />}
        </View>

        <Pressable accessibilityRole="button" onPress={useMyLocation} disabled={locating} style={({ pressed }) => [glass, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 }, pressed && { transform: [{ scale: 0.98 }] }]}>
          <IconTile icon="pin" size={38} radius={12} />
          <T w={700} size={14} style={{ flex: 1 }} color={C.blue}>
            {locating ? 'Finding your suburb…' : 'Use my current location'}
          </T>
          {locating && <ActivityIndicator size="small" color={C.blue} />}
        </Pressable>
        <FieldError message={error} />

        <FlatList
          data={results}
          keyExtractor={(p, i) => `${p.label}-${i}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8, paddingBottom: 24 }}
          ListEmptyComponent={
            q.trim().length >= 2 && !searching ? (
              <T size={13} color={C.muted} center style={{ marginTop: 12 }}>
                No matching suburbs. Check the spelling or try a postcode.
              </T>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => choose(item)} disabled={saving}>
              {({ pressed }) => (
                <Glass radius={16} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 }, pressed && { borderColor: C.borderStrong }]}>
                  <Icon name="pin" size={18} color={C.orange} />
                  <T w={700} size={14} style={{ flex: 1 }}>
                    {item.label}
                  </T>
                  <Icon name="chevron" size={16} strokeWidth={2.2} color={C.muted} />
                </Glass>
              )}
            </Pressable>
          )}
        />
      </View>
    </Screen>
  );
}
