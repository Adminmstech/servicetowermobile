import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, PermissionsAndroid, Platform, Pressable, TextInput, View } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { C, F, glass } from '../theme';
import { Icon } from '../components/Icon';
import { Glass, IconTile, Screen, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { ApiError, errorMessage } from '../api/client';
import { searchApi, taskerApi } from '../api/services';
import type { CityLocation, Place } from '../api/types';
import { useApp } from '../state/AppState';
import { RootProps } from '../navigation/types';

const TITLES = { home: 'Your suburb', job: 'Where’s the job?', serviceArea: 'Your service area' } as const;

/** Address search can be switched off on the server (e.g. no maps key yet). */
const isGeoOff = (e: unknown) => e instanceof ApiError && (e.code === 'PROVIDER_NOT_CONFIGURED' || e.code === 'SERVICE_UNAVAILABLE');

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/**
 * Fallback place while address search is off: the typed suburb (or postcode) inside a city from /app/config.
 * Uses the city centre (or the phone's own position) for coordinates.
 */
function placeFromCity(city: CityLocation, typed: string, coords?: { lat: number; lng: number }): Place {
  const t = typed.trim().replace(/\s+/g, ' ');
  const postcode = /^\d{4}$/.test(t) ? t : undefined;
  const suburb = t && !postcode ? t.replace(/\b\w/g, c => c.toUpperCase()) : undefined;
  const name = suburb ?? city.name;
  return {
    label: [name, city.region, postcode].filter(Boolean).join(' '),
    suburb: suburb ?? city.name,
    state: city.region,
    postcode,
    lat: coords?.lat ?? city.center.lat,
    lng: coords?.lng ?? city.center.lng,
  };
}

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
  const { setHomePlace, setDraft, setPickedServiceArea, config, user } = useApp();
  const cities = config.locations ?? [];
  const [geoOff, setGeoOff] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || geoOff) return setResults([]);
    setSearching(true);
    const t = setTimeout(() => {
      searchApi
        .places(term)
        .then(
          r => {
            setResults(Array.isArray(r.data) ? r.data : []);
            setError(undefined);
          },
          e => (isGeoOff(e) && cities.length ? setGeoOff(true) : setError(errorMessage(e))),
        )
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q, geoOff, cities.length]);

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
      // Customers find tradies by service area, not home suburb: offer to move it too.
      if (user?.roles?.includes('tasker')) await offerServiceAreaMove(place);
    }
    navigation.goBack();
  };

  const offerServiceAreaMove = async (place: Place) => {
    const profile = await taskerApi.profile().then(r => r.data, () => null);
    const area = profile?.serviceArea;
    if (!area || area.label === place.label) return;
    await new Promise<void>(resolve =>
      Alert.alert(
        'Move your service area too?',
        `Customers find you by your service area, which is still ${area.label} (${area.radiusKm} km). Change it to ${place.label}?`,
        [
          { text: 'Keep it', style: 'cancel', onPress: () => resolve() },
          {
            text: 'Move it',
            onPress: () =>
              taskerApi
                .updateProfile({ serviceArea: { label: place.label, lat: place.lat, lng: place.lng, radiusKm: area.radiusKm } })
                .catch(e => Alert.alert('Couldn’t move your service area', errorMessage(e)))
                .finally(resolve),
          },
        ],
        { cancelable: true, onDismiss: () => resolve() },
      ),
    );
  };

  const useMyLocation = async () => {
    setError(undefined);
    if (!(await askLocationPermission())) return setError('Location permission is off. Search for your suburb instead.');
    setLocating(true);
    Geolocation.getCurrentPosition(
      async pos => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        try {
          const r = await searchApi.reverse(here.lat, here.lng);
          if (r.data) await choose(r.data);
          else setError('We couldn’t find a suburb at your location. Try searching instead.');
        } catch (e) {
          if (isGeoOff(e) && cities.length) {
            // No reverse geocoding yet: use the nearest city we serve (and the typed suburb, if any).
            setGeoOff(true);
            const nearest = cities.slice().sort((a, b) => km(here, a.center) - km(here, b.center))[0];
            if (km(here, nearest.center) > (nearest.radiusKm ?? 70) * 1.5) {
              setError('TradeMate isn’t in your area yet. Pick the nearest city below.');
            } else await choose(placeFromCity(nearest, q, here));
          } else setError(errorMessage(e));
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
          ListFooterComponent={
            geoOff || q.trim().length < 2 ? (
              <View style={{ gap: 8, marginTop: results.length ? 8 : 0 }}>
                <T w={800} size={13} color={C.muted}>
                  {geoOff
                    ? q.trim()
                      ? `Which city is ${q.trim()} in?`
                      : 'Suburb search is coming soon. Type your suburb above, then pick its city.'
                    : 'Or choose a city'}
                </T>
                {cities.map(c => (
                  <Pressable key={c.id} accessibilityRole="button" onPress={() => choose(placeFromCity(c, geoOff ? q : ''))} disabled={saving}>
                    {({ pressed }) => (
                      <Glass radius={16} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 }, pressed && { borderColor: C.borderStrong }]}>
                        <Icon name="home" size={18} color={C.blue} />
                        <T w={700} size={14} style={{ flex: 1 }}>
                          {geoOff && q.trim() ? placeFromCity(c, q).label : `${c.name} ${c.region}`}
                        </T>
                        <Icon name="chevron" size={16} strokeWidth={2.2} color={C.muted} />
                      </Glass>
                    )}
                  </Pressable>
                ))}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            !geoOff && q.trim().length >= 2 && !searching ? (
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
