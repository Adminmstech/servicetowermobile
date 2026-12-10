import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button, T } from './ui';
import { FieldError } from './states';

/** Bottom sheet asking for a short reason (e.g. cancelling a job). Android has no Alert.prompt. */
export function ReasonSheet({
  visible,
  title,
  body,
  required,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  body?: string;
  required?: boolean;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (visible) {
      setReason('');
      setTouched(false);
    }
  }, [visible]);
  const missing = required && reason.trim().length < 3;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(14,27,42,0.4)' }} onPress={busy ? undefined : onClose} accessibilityLabel="Close" />
        <View style={{ gap: 12, padding: 20, paddingBottom: 20 + insets.bottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: C.white, borderWidth: 1, borderColor: C.border }}>
          <T w={800} size={18} accessibilityRole="header">
            {title}
          </T>
          {body ? (
            <T size={14} lh={1.45} color={C.muted}>
              {body}
            </T>
          ) : null}
          <TextInput
            accessibilityLabel={required ? 'Reason' : 'Reason (optional)'}
            placeholder={required ? 'Let them know why' : 'Reason (optional)'}
            placeholderTextColor={C.placeholder}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={500}
            style={{ minHeight: 84, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: C.line, textAlignVertical: 'top', fontFamily: F[500], fontSize: 14, color: C.ink }}
          />
          <FieldError message={(touched && missing ? 'Please add a short reason.' : undefined) ?? error} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Keep job" variant="soft" size={15} style={{ flex: 1 }} disabled={busy} onPress={onClose} />
            <Button
              label={busy ? 'Please wait…' : confirmLabel}
              variant="orange"
              size={15}
              style={{ flex: 1 }}
              disabled={busy}
              onPress={() => {
                setTouched(true);
                if (!missing) onConfirm(reason.trim());
              }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
