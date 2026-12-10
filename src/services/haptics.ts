import { Vibration } from 'react-native';
import { getDatabase } from './db';

const SETTING_KEY = 'haptics_enabled';
let cachedEnabled: boolean | null = null;

export function isHapticsEnabled(): boolean {
  if (cachedEnabled !== null) {
    return cachedEnabled;
  }
  try {
    const db = getDatabase();
    const row = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [SETTING_KEY]
    );
    cachedEnabled = row ? row.value !== 'false' : true;
  } catch {
    cachedEnabled = true;
  }
  return cachedEnabled;
}

export function setHapticsEnabled(enabled: boolean): void {
  cachedEnabled = enabled;
  try {
    const db = getDatabase();
    db.runSync(
      `INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)`,
      [SETTING_KEY, enabled ? 'true' : 'false']
    );
  } catch {
    // Ignore DB errors safely
  }
}

export function triggerHaptic(durationMs = 10): void {
  if (!isHapticsEnabled()) {
    return;
  }
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Ignore on platforms without vibration hardware
  }
}
