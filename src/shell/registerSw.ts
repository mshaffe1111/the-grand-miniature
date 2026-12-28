/**
 * Production-Only Offline Service Worker Registration for THE GRAND MINIATURE.
 * Strictly gated behind import.meta.env.PROD so localhost dev (:4173) and Playwright runs
 * never suffer stale Service Worker cache hijacks.
 */

import { resolveAssetUrl } from '../contracts/puzzle';

let registrationAttempted = false;

export async function registerProductionServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!import.meta.env.PROD) {
    return null;
  }
  if (registrationAttempted) {
    return null;
  }
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return null;
  }
  if (!('serviceWorker' in navigator)) {
    return null;
  }

  registrationAttempted = true;

  try {
    const swUrl = resolveAssetUrl('./sw.js');
    const registration = await navigator.serviceWorker.register(swUrl);
    return registration;
  } catch {
    // Offline or restricted context (e.g. file:// or private iframe) — continue gracefully
    return null;
  }
}
