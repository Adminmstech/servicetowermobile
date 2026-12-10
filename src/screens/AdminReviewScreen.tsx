import React, { useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Button, Glass, Pill, Screen, T, TopBar } from '../components/ui';
import { ErrorState, LoadingState } from '../components/states';
import { ReasonSheet } from '../components/ReasonSheet';
import { refreshControl } from '../components/jobs';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { adminApi } from '../api/services';
import type { AdminVerificationFile } from '../api/types';
import { RootProps } from '../navigation/types';
import { docLabel } from './AdminVerificationsScreen';

type Target = { kind: 'identity' } | { kind: 'abn' } | { kind: 'licence'; id: string; label: string };

/**
 * Admin: one tradie's verification file. Document links expire after a few minutes, so
 * "Open" always fetches a fresh file first.
 */
export function AdminReviewScreen({ navigation, route }: RootProps<'AdminReview'>) {
  const { userId, name } = route.params;
  const q = useApi(() => adminApi.verificationFile(userId), [userId]);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Target | null>(null);
  const [rejectError, setRejectError] = useState<string>();
  const f = q.data;

  const openDoc = async (pick: (file: AdminVerificationFile) => string | null | undefined) => {
    try {
      const fresh = (await adminApi.verificationFile(userId)).data;
      q.setData(fresh);
      const url = pick(fresh);
      if (!url) return Alert.alert('No document', 'This document isn’t available.');
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert('Couldn’t open the document', errorMessage(e));
    }
  };

  const decide = async (t: Target, decision: 'approve' | 'reject', reason?: string) => {
    const key = t.kind === 'licence' ? t.id : t.kind;
    setBusy(key);
    setRejectError(undefined);
    try {
      const r =
        t.kind === 'identity'
          ? await adminApi.reviewIdentity(userId, decision, reason)
          : t.kind === 'abn'
            ? await adminApi.reviewAbn(userId, decision, reason)
            : await adminApi.reviewLicence(t.id, decision, reason);
      if (r.data) q.setData(r.data);
      else q.refresh();
      setRejecting(null);
    } catch (e) {
      const fe = e instanceof ApiError ? e.fieldErrors.reason : undefined;
      if (decision === 'reject') setRejectError(fe ?? errorMessage(e));
      else Alert.alert('Couldn’t save', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const approve = (t: Target, what: string) =>
    Alert.alert(`Approve ${what}?`, 'The tradie is told straight away and it shows on their profile.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve', onPress: () => decide(t, 'approve') },
    ]);

  const fullName = f ? [f.user.firstName, f.user.lastName].filter(Boolean).join(' ') : name;
  const abn = f?.profile?.abn && typeof f.profile.abn === 'object' ? (f.profile.abn as { number?: string; businessName?: string | null; status?: string }) : null;

  return (
    <Screen>
      <TopBar title={fullName || 'Tradie'} titleSize={18} onBack={() => navigation.goBack()} />
      {q.loading ? (
        <LoadingState />
      ) : !f ? (
        <View style={{ padding: 20 }}>
          <ErrorState error={q.error} onRetry={q.reload} />
        </View>
      ) : (
        <ScrollView refreshControl={refreshControl(q.refreshing, q.refresh)} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}>
          <Glass radius={20} style={{ gap: 4, padding: 16 }}>
            <T w={800} size={15}>
              {fullName}
            </T>
            {f.user.email ? (
              <T size={13} color={C.muted}>
                {f.user.email}
              </T>
            ) : null}
            {f.user.phone ? (
              <T size={13} color={C.muted}>
                {f.user.phone}
              </T>
            ) : null}
            {f.profile?.headline ? (
              <T size={13} style={{ marginTop: 4 }}>
                {f.profile.headline}
              </T>
            ) : null}
          </Glass>

          {/* ID check */}
          <Section title="ID check" status={f.identity.status}>
            {f.identity.status === 'none' ? (
              <T size={13} color={C.muted}>
                Not sent yet.
              </T>
            ) : (
              <>
                <T size={13} color={C.muted}>
                  {docLabel(f.identity.documentType)}
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {f.identity.documents.front ? <DocButton label="Front" onPress={() => openDoc(x => x.identity.documents.front)} /> : null}
                  {f.identity.documents.back ? <DocButton label="Back" onPress={() => openDoc(x => x.identity.documents.back)} /> : null}
                  {f.identity.documents.selfie ? <DocButton label="Selfie" onPress={() => openDoc(x => x.identity.documents.selfie)} /> : null}
                </View>
                {f.identity.rejectionReason ? (
                  <T size={12} color={C.muted}>
                    Rejected: {f.identity.rejectionReason}
                  </T>
                ) : null}
                {f.identity.status === 'pending' ? (
                  <Decision busy={busy === 'identity'} onApprove={() => approve({ kind: 'identity' }, 'this ID check')} onReject={() => setRejecting({ kind: 'identity' })} />
                ) : null}
              </>
            )}
          </Section>

          {/* Licences */}
          {f.licences.map(l => (
            <Section key={l.id} title={`Licence · ${l.type}`} status={l.status}>
              <T size={13} color={C.muted}>
                {[l.issuer, l.region, l.number ? `No. ${l.number}` : null, l.expiresAt ? `expires ${new Date(l.expiresAt).toLocaleDateString('en-AU')}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
              {l.documentUrl ? <DocButton label="Open licence" onPress={() => openDoc(x => x.licences.find(y => y.id === l.id)?.documentUrl)} /> : null}
              {l.rejectionReason ? (
                <T size={12} color={C.muted}>
                  Rejected: {l.rejectionReason}
                </T>
              ) : null}
              {l.status === 'pending' ? (
                <Decision
                  busy={busy === l.id}
                  onApprove={() => approve({ kind: 'licence', id: l.id, label: l.type }, `the ${l.type} licence`)}
                  onReject={() => setRejecting({ kind: 'licence', id: l.id, label: l.type })}
                />
              ) : null}
            </Section>
          ))}

          {/* ABN */}
          {abn ? (
            <Section title={`ABN · ${abn.number ?? ''}`} status={abn.status ?? 'none'}>
              {abn.businessName ? (
                <T size={13} color={C.muted}>
                  {abn.businessName}
                </T>
              ) : null}
              {f.abrLookupUrl ? <DocButton label="Check on the ABR" onPress={() => Linking.openURL(f.abrLookupUrl!)} /> : null}
              {abn.status === 'pending' ? (
                <Decision busy={busy === 'abn'} onApprove={() => approve({ kind: 'abn' }, 'this ABN')} onReject={() => setRejecting({ kind: 'abn' })} />
              ) : null}
            </Section>
          ) : null}
        </ScrollView>
      )}

      <ReasonSheet
        visible={!!rejecting}
        title="Reject this?"
        body="Tell the tradie what to fix. They’ll see this reason."
        required
        confirmLabel="Reject"
        busy={!!busy}
        error={rejectError}
        onConfirm={reason => rejecting && decide(rejecting, 'reject', reason)}
        onClose={() => setRejecting(null)}
      />
    </Screen>
  );
}

function Section({ title, status, children }: { title: string; status: string; children: React.ReactNode }) {
  const tone =
    status === 'pending'
      ? { bg: '#FFF1DE', fg: C.orangeDeep, label: 'Waiting' }
      : status === 'verified' || status === 'approved'
        ? { bg: '#E8F7EE', fg: C.green, label: 'Approved' }
        : status === 'rejected'
          ? { bg: '#FDECEC', fg: '#B42318', label: 'Rejected' }
          : status === 'expired'
            ? { bg: '#F2F4F7', fg: C.muted, label: 'Expired' }
            : null;
  return (
    <Glass radius={20} style={{ gap: 8, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <T w={800} size={14} style={{ flex: 1 }}>
          {title}
        </T>
        {tone ? <Pill label={tone.label} bg={tone.bg} color={tone.fg} size={11} w={700} /> : null}
      </View>
      {children}
    </Glass>
  );
}

function DocButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <Button label={label} variant="glass" icon="arrowRight" height={40} radius={12} size={13} onPress={onPress} />;
}

function Decision({ busy, onApprove, onReject }: { busy: boolean; onApprove: () => void; onReject: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
      <Button label="Reject" variant="glass" style={{ flex: 1 }} height={46} disabled={busy} onPress={onReject} />
      <Button label={busy ? 'Saving…' : 'Approve'} variant="orange" icon="check" style={{ flex: 1.3 }} height={46} disabled={busy} onPress={onApprove} />
    </View>
  );
}
