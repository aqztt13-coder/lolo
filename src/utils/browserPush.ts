export function isBrowserPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserPushPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserPushPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserPushSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showClinicPushNotification(title: string, body: string): void {
  if (!isBrowserPushSupported()) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      dir: 'rtl',
      lang: 'ar',
    });
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => {
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            dir: 'rtl',
            lang: 'ar',
          });
        })
        .catch(() => {});
    }
  }
}
