import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { C, F } from '../theme';
import { Icon } from '../components/Icon';
import { Button, FooterBar, Glass, Screen, T, TopBar } from '../components/ui';
import { FieldError } from '../components/states';
import { KeyboardView } from '../components/KeyboardView';
import { ApiError, errorMessage } from '../api/client';
import { tasksApi } from '../api/services';
import { RootProps } from '../navigation/types';

const LABELS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'];

/** Customer rates the tradie after the job is done. Shown on the tradie's public profile. */
export function RateJobScreen({ navigation, route }: RootProps<'RateJob'>) {
  const { taskId, name } = route.params;
  const who = name ?? 'your tradie';
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await tasksApi.review(taskId, rating, comment.trim());
      Alert.alert('Thanks for your review', `It’s now on ${who}’s profile.`);
      navigation.goBack();
    } catch (e) {
      const fe = e instanceof ApiError ? e.fieldErrors.comment ?? e.fieldErrors.rating : undefined;
      setError(fe ?? errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Rate the job" titleSize={18} onBack={() => navigation.goBack()} />
      <KeyboardView>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
          <T w={800} size={20}>
            How did {who} do?
          </T>
          <Glass radius={22} style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
                  accessibilityState={{ selected: n === rating }}
                  hitSlop={6}
                  onPress={() => setRating(n)}>
                  <Icon name="star" filled={n <= rating} size={40} color={n <= rating ? C.orange : C.line} />
                </Pressable>
              ))}
            </View>
            <T w={700} size={14} color={rating ? C.ink : C.muted}>
              {rating ? LABELS[rating] : 'Tap a star'}
            </T>
          </Glass>

          <View style={{ gap: 6 }}>
            <T w={700} size={13}>
              Tell others about the work (optional)
            </T>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Was it on time, tidy and well done?"
              placeholderTextColor={C.muted}
              multiline
              maxLength={1000}
              style={{
                minHeight: 120,
                textAlignVertical: 'top',
                padding: 14,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: C.line,
                backgroundColor: C.white,
                fontFamily: F[500],
                fontSize: 15,
                color: C.ink,
              }}
            />
            <T size={11} color={C.muted}>
              Your review shows your first name and initial. Don’t include phone numbers, emails or links.
            </T>
            {error ? <FieldError message={error} /> : null}
          </View>
        </ScrollView>
        <FooterBar>
          <Button label={busy ? 'Sending…' : 'Post review'} variant="orange" icon="check" style={{ flex: 1 }} disabled={!rating || busy} onPress={submit} />
        </FooterBar>
      </KeyboardView>
    </Screen>
  );
}
