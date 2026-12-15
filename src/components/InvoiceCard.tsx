import React, { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { C } from '../theme';
import { Icon } from './Icon';
import { Button, Glass, Pill, T } from './ui';
import { useApi } from '../api/hooks';
import { ApiError, errorMessage } from '../api/client';
import { invoicesApi } from '../api/services';

/**
 * The invoice for a completed job (customer or booked tradie), with a Download button that
 * opens the PDF in the browser, where it can be saved or shared.
 */
export function InvoiceCard({ taskId, refreshKey }: { taskId: string; refreshKey?: unknown }) {
  const q = useApi(() => invoicesApi.forTask(taskId), [taskId, refreshKey]);
  const [busy, setBusy] = useState(false);
  const inv = q.data;

  const download = async () => {
    if (!inv) return;
    setBusy(true);
    try {
      const r = await invoicesApi.download(inv.id);
      await Linking.openURL(r.data.url);
    } catch (e) {
      Alert.alert('Couldn’t open the invoice', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!inv) {
    if (q.loading) return null;
    // Issued a moment after the job completes.
    const notYet = q.error instanceof ApiError && q.error.code === 'INVOICE_NOT_FOUND';
    return (
      <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
        <Icon name="receipt" size={18} color={C.muted} />
        <T size={13} color={C.muted} style={{ flex: 1 }}>
          {notYet ? 'Your invoice is being prepared. Pull down to refresh.' : 'Couldn’t load the invoice.'}
        </T>
        {!notYet ? <Button label="Retry" variant="glass" height={36} radius={12} size={13} onPress={q.reload} /> : null}
      </Glass>
    );
  }

  return (
    <Glass radius={22} style={{ gap: 10, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="receipt" size={18} color={C.blue} />
        </View>
        <View style={{ flex: 1 }}>
          <T w={800} size={14}>
            {inv.kind === 'tax_invoice' ? 'Tax invoice' : 'Invoice'}
          </T>
          <T size={12} color={C.muted}>
            {inv.number} · {new Date(inv.issuedAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}
          </T>
        </View>
        {inv.status === 'void' ? <Pill label="VOID" size={11} bg="#FDECEC" color="#C62828" /> : null}
        <T w={800} size={18} color={C.blue}>
          {inv.total.label}
        </T>
      </View>
      <T size={13} color={C.muted}>
        {inv.gst ? `Includes GST of ${inv.gst.label}` : 'No GST charged'} · from {inv.seller.name}
        {inv.seller.abn ? ` (ABN ${inv.seller.abn})` : ''}
      </T>
      {inv.commission ? (
        <T size={13} color={C.muted}>
          TradeMate commission: {inv.commission.label} ({inv.commission.pct}%)
        </T>
      ) : null}
      {inv.status === 'void' && inv.voidReason ? (
        <T size={13} color={C.muted}>
          Voided: {inv.voidReason}
        </T>
      ) : null}
      <Button label={busy ? 'Opening…' : 'Download PDF'} iconLeft="download" variant="glass" height={46} radius={14} size={15} disabled={busy} onPress={download} />
    </Glass>
  );
}
