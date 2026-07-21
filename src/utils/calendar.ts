/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CalendarEvent, Conflict } from '../types';

// Simple date-manipulation utilities
export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalTime(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatDateTimeISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:${min}:${s}`;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

// Generate an array of 42 dates representing the calendar month grid (including previous/next month filler days)
export function getMonthGrid(year: number, month: number): Date[] {
  const firstDayOfMonth = new Date(year, month, 1);
  const dayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday, 6 is Saturday

  // Start with the Sunday before the first of the month
  const startDate = addDays(firstDayOfMonth, -dayOfWeek);

  const grid: Date[] = [];
  for (let i = 0; i < 42; i++) {
    grid.push(addDays(startDate, i));
  }
  return grid;
}

// Generate the 7 dates for the week containing the specified date
export function getWeekGrid(date: Date): Date[] {
  const currentDay = date.getDay(); // 0 is Sunday
  const startOfWeek = addDays(date, -currentDay);
  
  const grid: Date[] = [];
  for (let i = 0; i < 7; i++) {
    grid.push(addDays(startOfWeek, i));
  }
  return grid;
}

// Basic RRULE occurrence expansion
// Expands an event's recurrences that fall within the [viewStart, viewEnd] window.
// Returns a list of temporary "virtual" events, keeping their base properties but with adjusted start/end dates.
export function expandRecurrences(
  events: CalendarEvent[],
  viewStart: Date,
  viewEnd: Date
): CalendarEvent[] {
  const expanded: CalendarEvent[] = [];
  const startLimit = viewStart.getTime();
  const endLimit = viewEnd.getTime();

  for (const event of events) {
    const origStart = new Date(event.start);
    const origEnd = new Date(event.end);
    const durationMs = origEnd.getTime() - origStart.getTime();

    if (!event.isRecurring || !event.rrule) {
      // Non-recurring event: include if it falls within our view
      if (origEnd.getTime() >= startLimit && origStart.getTime() <= endLimit) {
        expanded.push(event);
      }
      continue;
    }

    // Parse simple recurring patterns: FREQ=DAILY, FREQ=WEEKLY
    const rruleStr = event.rrule;
    const parts = rruleStr.split(';');
    let freq = 'DAILY';
    let interval = 1;
    let count = 100; // Cap to avoid infinite loops
    let byDay: string[] = [];

    for (const part of parts) {
      const [key, value] = part.split('=');
      if (key === 'FREQ') freq = value;
      if (key === 'INTERVAL') interval = parseInt(value, 10) || 1;
      if (key === 'COUNT') count = parseInt(value, 10) || 100;
      if (key === 'BYDAY') byDay = value.split(',');
    }

    let occurrences = 0;
    let currentStart = new Date(origStart);

    // Loop through days/weeks to find occurrences in the view range
    // We cap searching up to 1 year from original event start to remain fast and safe
    const maxSearchDate = addDays(origStart, 365);
    
    while (currentStart.getTime() <= maxSearchDate.getTime() && occurrences < count) {
      const currentEnd = new Date(currentStart.getTime() + durationMs);

      // 1. Handle DAILY freq
      if (freq === 'DAILY') {
        if (currentEnd.getTime() >= startLimit && currentStart.getTime() <= endLimit) {
          expanded.push({
            ...event,
            id: `${event.id}-occ-${occurrences}`,
            start: formatDateTimeISO(currentStart),
            end: formatDateTimeISO(currentEnd),
          });
        }
        occurrences++;
        currentStart = addDays(currentStart, interval);
      }
      // 2. Handle WEEKLY freq
      else if (freq === 'WEEKLY') {
        // If BYDAY is specified, we check if the current day of the week matches
        if (byDay.length > 0) {
          const weekdayMap: { [key: string]: number } = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
          const activeDays = byDay.map(day => weekdayMap[day.trim().toUpperCase()]);
          
          // Check all 7 days of the current week
          const weekStart = new Date(currentStart);
          const currentDayOfWeek = weekStart.getDay();
          // Adjust to Sunday of this week
          const sundayOfWeek = addDays(weekStart, -currentDayOfWeek);

          for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
            const checkDay = addDays(sundayOfWeek, dayOffset);
            // Must not be before the original start date
            if (checkDay.getTime() < origStart.getTime()) continue;

            if (activeDays.includes(checkDay.getDay())) {
              const occStart = new Date(checkDay);
              occStart.setHours(origStart.getHours(), origStart.getMinutes(), origStart.getSeconds());
              const occEnd = new Date(occStart.getTime() + durationMs);

              if (occEnd.getTime() >= startLimit && occStart.getTime() <= endLimit) {
                expanded.push({
                  ...event,
                  id: `${event.id}-occ-${occurrences}-${dayOffset}`,
                  start: formatDateTimeISO(occStart),
                  end: formatDateTimeISO(occEnd),
                });
              }
              occurrences++;
            }
          }
          currentStart = addDays(currentStart, 7 * interval);
        } else {
          // Standard weekly recurrence on the same day-of-week
          if (currentEnd.getTime() >= startLimit && currentStart.getTime() <= endLimit) {
            expanded.push({
              ...event,
              id: `${event.id}-occ-${occurrences}`,
              start: formatDateTimeISO(currentStart),
              end: formatDateTimeISO(currentEnd),
            });
          }
          occurrences++;
          currentStart = addDays(currentStart, 7 * interval);
        }
      } else {
        // Unsupported recurrence, fallback to single instance
        if (currentEnd.getTime() >= startLimit && currentStart.getTime() <= endLimit) {
          expanded.push(event);
        }
        break;
      }
    }
  }

  return expanded;
}

// Check if two individual events overlap in time
export function isOverlapping(startA: string, endA: string, startB: string, endB: string): boolean {
  const sA = new Date(startA).getTime();
  const eA = new Date(endA).getTime();
  const sB = new Date(startB).getTime();
  const eB = new Date(endB).getTime();
  return sA < eB && eA > sB;
}

// Detect all conflicts (overlaps) in the visible events list
export function detectConflicts(visibleEvents: CalendarEvent[]): Conflict[] {
  const conflicts: Conflict[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < visibleEvents.length; i++) {
    for (let j = i + 1; j < visibleEvents.length; j++) {
      const eA = visibleEvents[i];
      const eB = visibleEvents[j];

      // Strip virtual occurrence IDs to check real base events
      const baseIdA = eA.id.split('-occ-')[0];
      const baseIdB = eB.id.split('-occ-')[0];

      // Avoid flagging an event as conflicting with its own recurring instances
      if (baseIdA === baseIdB) continue;

      if (isOverlapping(eA.start, eA.end, eB.start, eB.end)) {
        const pairKey = [eA.id, eB.id].sort().join('|');
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          
          const startA = new Date(eA.start);
          const endA = new Date(eA.end);
          const timeStr = `${startA.toLocaleDateString()} ${formatLocalTime(startA)}-${formatLocalTime(endA)}`;

          conflicts.push({
            eventA: eA,
            eventB: eB,
            timeString: timeStr
          });
        }
      }
    }
  }
  return conflicts;
}

// Search for non-overlapping free time slots on a given day (between 08:00 and 18:00)
// To propose as conflict resolutions.
export function suggestAlternativeSlots(
  targetDay: Date,
  durationMs: number,
  allExpandedEventsOnDay: CalendarEvent[]
): { start: string; end: string }[] {
  const suggestions: { start: string; end: string }[] = [];
  
  // Working hours: 08:00 to 18:00
  const workStart = new Date(targetDay);
  workStart.setHours(8, 0, 0, 0);
  const workEnd = new Date(targetDay);
  workEnd.setHours(18, 0, 0, 0);

  // Grid steps of 30 minutes
  const stepMs = 30 * 60 * 1000;
  let cursor = workStart.getTime();

  while (cursor + durationMs <= workEnd.getTime()) {
    const slotStart = new Date(cursor);
    const slotEnd = new Date(cursor + durationMs);
    const slotStartStr = formatDateTimeISO(slotStart);
    const slotEndStr = formatDateTimeISO(slotEnd);

    // Check if this slot overlaps with ANY event on this day
    let hasConflict = false;
    for (const event of allExpandedEventsOnDay) {
      if (isOverlapping(slotStartStr, slotEndStr, event.start, event.end)) {
        hasConflict = true;
        break;
      }
    }

    if (!hasConflict) {
      suggestions.push({
        start: slotStartStr,
        end: slotEndStr,
      });
      // Find up to 3 slots
      if (suggestions.length >= 3) break;
    }

    cursor += stepMs;
  }

  // If working hours are packed, search on the next day!
  if (suggestions.length < 3) {
    const nextDay = addDays(targetDay, 1);
    const nextDayStart = new Date(nextDay);
    nextDayStart.setHours(8, 0, 0, 0);
    const nextDayEnd = new Date(nextDay);
    nextDayEnd.setHours(18, 0, 0, 0);
    
    let cursorNext = nextDayStart.getTime();
    while (cursorNext + durationMs <= nextDayEnd.getTime()) {
      const slotStart = new Date(cursorNext);
      const slotEnd = new Date(cursorNext + durationMs);
      const slotStartStr = formatDateTimeISO(slotStart);
      const slotEndStr = formatDateTimeISO(slotEnd);

      let hasConflict = false;
      for (const event of allExpandedEventsOnDay) {
        if (isOverlapping(slotStartStr, slotEndStr, event.start, event.end)) {
          hasConflict = true;
          break;
        }
      }

      if (!hasConflict) {
        suggestions.push({
          start: slotStartStr,
          end: slotEndStr,
        });
        if (suggestions.length >= 4) break;
      }
      cursorNext += stepMs;
    }
  }

  return suggestions.slice(0, 3);
}
