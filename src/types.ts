/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start: string; // ISO format: YYYY-MM-DDTHH:mm:ss
  end: string;   // ISO format: YYYY-MM-DDTHH:mm:ss
  isRecurring: boolean;
  rrule?: string; // Standard RRULE (e.g. "FREQ=DAILY;INTERVAL=1" or "FREQ=WEEKLY;BYDAY=MO,WE,FR")
  timezone: string; // E.g., "America/Los_Angeles"
  color?: string; // Optional hex or Tailwind class for visualization
}

export type ActionType = 'ADD' | 'UPDATE' | 'DELETE';

export interface ProposedAction {
  type: ActionType;
  eventId?: string; // Required for UPDATE/DELETE
  event?: {
    title?: string;
    description?: string;
    start?: string;
    end?: string;
    isRecurring?: boolean;
    rrule?: string;
    timezone?: string;
    color?: string;
  };
}

export interface AiProposal {
  explanation: string;
  actions: ProposedAction[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  proposal?: AiProposal;
  isPendingApproval?: boolean;
  isApproved?: boolean;
  isRejected?: boolean;
}

export interface Conflict {
  eventA: CalendarEvent;
  eventB: CalendarEvent;
  timeString: string;
}
