import * as moment from 'moment-timezone';

export const INDIA_TIMEZONE = 'Asia/Kolkata';

/**
 * Format datetime for ClickHouse DateTime column (YYYY-MM-DD HH:mm:ss) in IST
 * @param date - Date object or ISO string to format
 * @returns Formatted datetime string in IST
 */
export function formatDateTimeForDB(date: Date | string = new Date()): string {
  return moment.tz(date, INDIA_TIMEZONE).format('YYYY-MM-DD HH:mm:ss');
}

/**
 * Format date for ClickHouse Date column (YYYY-MM-DD) in IST
 * @param date - Date object or ISO string to format
 * @returns Formatted date string in IST
 */
export function formatDateForDB(date: Date | string = new Date()): string {
  return moment.tz(date, INDIA_TIMEZONE).format('YYYY-MM-DD');
}

/**
 * Get current datetime in IST
 * @returns Current datetime as Date object in IST
 */
export function getNowIST(): Date {
  return moment.tz(INDIA_TIMEZONE).toDate();
}

