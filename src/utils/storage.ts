import {
  INITIAL_CHAT_MESSAGES,
  INITIAL_NOTIFICATIONS,
} from '../data/clinicData';
import type {
  Appointment,
  ChatMessage,
  NotificationItem,
} from '../types/clinic';
import { createInitialSeedAppointments } from './bookingLogic';

const STORAGE_KEYS = {
  appointments: 'pearl_smile_appointments_v1',
  favorites: 'pearl_smile_favorites_v1',
  notifications: 'pearl_smile_notifications_v1',
  messages: 'pearl_smile_messages_v1',
  onboarded: 'pearl_smile_onboarded_v1',
} as const;

function safeReadJSON<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJSON<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function loadAppointments(): Appointment[] {
  const stored = safeReadJSON<Appointment[]>(STORAGE_KEYS.appointments);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  const seeded = createInitialSeedAppointments();
  safeWriteJSON(STORAGE_KEYS.appointments, seeded);
  return seeded;
}

export function saveAppointments(appointments: Appointment[]): void {
  safeWriteJSON(STORAGE_KEYS.appointments, appointments);
}

export function loadFavorites(): string[] {
  const stored = safeReadJSON<string[]>(STORAGE_KEYS.favorites);
  if (stored && Array.isArray(stored)) {
    return stored;
  }
  const defaults = ['dr-omar'];
  safeWriteJSON(STORAGE_KEYS.favorites, defaults);
  return defaults;
}

export function saveFavorites(favorites: string[]): void {
  safeWriteJSON(STORAGE_KEYS.favorites, favorites);
}

export function loadNotifications(): NotificationItem[] {
  const stored = safeReadJSON<NotificationItem[]>(STORAGE_KEYS.notifications);
  if (stored && Array.isArray(stored)) {
    return stored;
  }
  safeWriteJSON(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS);
  return INITIAL_NOTIFICATIONS;
}

export function saveNotifications(notifications: NotificationItem[]): void {
  safeWriteJSON(STORAGE_KEYS.notifications, notifications);
}

export function loadChatMessages(): ChatMessage[] {
  const stored = safeReadJSON<ChatMessage[]>(STORAGE_KEYS.messages);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  safeWriteJSON(STORAGE_KEYS.messages, INITIAL_CHAT_MESSAGES);
  return INITIAL_CHAT_MESSAGES;
}

export function saveChatMessages(messages: ChatMessage[]): void {
  safeWriteJSON(STORAGE_KEYS.messages, messages);
}

export function loadOnboardingDone(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.onboarded) === 'true';
  } catch {
    return false;
  }
}

export function saveOnboardingDone(done: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.onboarded, done ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function resetAllClinicStorage(): {
  appointments: Appointment[];
  favorites: string[];
  notifications: NotificationItem[];
  messages: ChatMessage[];
} {
  const appointments = createInitialSeedAppointments();
  const favorites = ['dr-omar'];
  const notifications = INITIAL_NOTIFICATIONS;
  const messages = INITIAL_CHAT_MESSAGES;

  saveAppointments(appointments);
  saveFavorites(favorites);
  saveNotifications(notifications);
  saveChatMessages(messages);

  return { appointments, favorites, notifications, messages };
}
