import { Linking } from 'react-native';
import { getDatabase } from './db';

const PLAY_STORE_MARKET_URI = 'market://details?id=com.reselltracker.app';
const PLAY_STORE_WEB_URL = 'https://play.google.com/store/apps/details?id=com.reselltracker.app';

const KEY_PROFITABLE_SALES = 'review_profitable_sales_count';
const KEY_REVIEW_DONE = 'review_prompt_completed';
const KEY_REVIEW_DISMISSED_AT = 'review_prompt_dismissed_count';

/**
 * Records a profitable sale and returns true if this is a great moment
 * to gently ask the user for a Google Play review (3rd profitable sale,
 * and once more at 10th if previously postponed).
 */
export function recordProfitableSaleAndShouldPromptReview(): boolean {
  try {
    const db = getDatabase();
    const doneRow = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [KEY_REVIEW_DONE]
    );
    if (doneRow?.value === 'true') {
      return false;
    }

    const countRow = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [KEY_PROFITABLE_SALES]
    );
    const nextCount = (countRow ? parseInt(countRow.value, 10) || 0 : 0) + 1;
    db.runSync(
      'INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)',
      [KEY_PROFITABLE_SALES, nextCount.toString()]
    );

    const dismissedRow = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [KEY_REVIEW_DISMISSED_AT]
    );
    const dismissedCount = dismissedRow ? parseInt(dismissedRow.value, 10) || 0 : 0;

    if (nextCount === 3 && dismissedCount === 0) {
      return true;
    }
    if (nextCount === 10 && dismissedCount <= 1) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function markReviewCompleted(): void {
  try {
    const db = getDatabase();
    db.runSync(
      'INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)',
      [KEY_REVIEW_DONE, 'true']
    );
  } catch {
    // ignore
  }
}

export function markReviewPostponed(): void {
  try {
    const db = getDatabase();
    const row = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [KEY_REVIEW_DISMISSED_AT]
    );
    const next = (row ? parseInt(row.value, 10) || 0 : 0) + 1;
    db.runSync(
      'INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)',
      [KEY_REVIEW_DISMISSED_AT, next.toString()]
    );
  } catch {
    // ignore
  }
}

export async function openPlayStoreReview(): Promise<void> {
  markReviewCompleted();
  try {
    const canOpenMarket = await Linking.canOpenURL(PLAY_STORE_MARKET_URI);
    if (canOpenMarket) {
      await Linking.openURL(PLAY_STORE_MARKET_URI);
      return;
    }
  } catch {
    // fallback to web URL
  }
  try {
    await Linking.openURL(PLAY_STORE_WEB_URL);
  } catch {
    // ignore
  }
}
