import type { PushData } from '../native/push';
import { navigationRef } from './navigationRef';

/**
 * Opens the screen a notification is about (push tap or a row in the bell list), routing on `type`.
 * Unknown types are ignored (the server may add new ones before the app knows them).
 */
export function routePush(data: PushData, attempt = 0) {
  const type = typeof data.type === 'string' ? data.type : '';
  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const taskId = str(data.taskId);
  const conversationId = str(data.conversationId);
  const offerId = str(data.offerId);

  // Cold start: the navigator may not be mounted yet.
  if (!navigationRef.isReady()) {
    if (attempt < 20) setTimeout(() => routePush(data, attempt + 1), 250);
    return;
  }

  if (/^message/.test(type)) {
    if (conversationId || offerId) navigationRef.navigate('ChatThread', { conversationId, offerId });
    else navigationRef.navigate('Tabs', { screen: 'Chat' });
  } else if (/^offer_(received|updated|withdrawn)$/.test(type) && taskId) {
    // A customer's job got a new or changed quote.
    navigationRef.navigate('Quotes', { taskId });
  } else if (/^(offer_accepted|offer_not_selected|task_|review_|job_reminder|tradie_on_way|invoice_)/.test(type) && taskId) {
    navigationRef.navigate('JobDetail', { taskId });
  } else if (/^subscription_/.test(type)) {
    navigationRef.navigate('Plan');
  } else if (type === 'roster_summary') {
    navigationRef.navigate('Tabs', { screen: 'Roster' });
  } else if (type === 'verification_submitted') {
    // Admins: straight to that tradie's documents.
    const taskerId = str(data.taskerId);
    if (taskerId) navigationRef.navigate('AdminReview', { userId: taskerId });
    else navigationRef.navigate('AdminVerifications');
  } else if (/^verification_(approved|rejected)$/.test(type)) {
    navigationRef.navigate('TaskerProfile');
  }
}
