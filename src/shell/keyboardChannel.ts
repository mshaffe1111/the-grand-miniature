import type {
  KeyboardEventPayload,
  KeyboardInputChannel,
  KeyboardListener,
} from '../contracts/puzzle';

export function createKeyboardChannel(): KeyboardInputChannel {
  const listeners = new Set<KeyboardListener>();

  return {
    subscribe(listener: KeyboardListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(event: KeyboardEventPayload): void {
      for (const listener of Array.from(listeners)) {
        try {
          listener(event);
        } catch {
          // Isolate listener errors so input channel stays responsive
        }
      }
    },
  };
}
