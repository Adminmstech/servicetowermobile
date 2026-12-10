/** App-wide signals raised by the network layer and handled by the session/root UI. */
export type ApiEvent =
  | { type: 'signedOut'; reason: string } // refresh token invalid/reused, account deleted
  | { type: 'suspended'; message: string }
  | { type: 'updateRequired'; storeUrl?: string; message: string }
  | { type: 'roleNotAllowed'; message: string }; // e.g. quoting while in customer mode

type Listener = (e: ApiEvent) => void;
const listeners = new Set<Listener>();

export const apiEvents = {
  on(fn: Listener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  emit(e: ApiEvent) {
    listeners.forEach(l => l(e));
  },
};
