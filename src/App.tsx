/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, ChevronLeft, ChevronRight, Sparkles, Plus, AlertTriangle, 
  MapPin, Check, RotateCcw, Clock, HelpCircle, ArrowRight, CornerDownLeft, Info
} from 'lucide-react';
import { CalendarEvent, ChatMessage, AiProposal, Conflict } from './types';
import CalendarGrid from './components/CalendarGrid';
import AiSidebar from './components/AiSidebar';
import EventModal from './components/EventModal';
import { 
  formatLocalDate, 
  addDays, 
  expandRecurrences, 
  detectConflicts, 
  suggestAlternativeSlots,
  formatDateTimeISO,
  formatLocalTime,
  getWeekGrid
} from './utils/calendar';

// Initial high-quality mock data anchored around Tuesday, July 21, 2026
const SEED_EVENTS: CalendarEvent[] = [
  {
    id: 'seed-1',
    title: 'Weekly Team Sync',
    description: 'Sync with engineers and designers on development milestones.',
    start: '2026-07-21T10:00:00',
    end: '2026-07-21T11:00:00',
    isRecurring: true,
    rrule: 'FREQ=WEEKLY;BYDAY=TU;INTERVAL=1',
    timezone: 'America/Los_Angeles',
    color: '#4F46E5', // Indigo
  },
  {
    id: 'seed-2',
    title: 'Lunch Break',
    description: 'Block daily time to recharge and eat.',
    start: '2026-07-20T12:00:00',
    end: '2026-07-20T13:00:00',
    isRecurring: true,
    rrule: 'FREQ=DAILY;INTERVAL=1',
    timezone: 'America/Los_Angeles',
    color: '#D97706', // Amber
  },
  {
    id: 'seed-3',
    title: 'Design Review',
    description: 'Review updated Figma wireframes for the core calendar workflow.',
    start: '2026-07-22T14:00:00',
    end: '2026-07-22T15:30:00',
    isRecurring: false,
    timezone: 'America/Los_Angeles',
    color: '#059669', // Emerald
  },
  // Intentional overlap conflict for onboarding
  {
    id: 'seed-4',
    title: 'Strategy Prep session',
    description: 'Review spreadsheet slide materials for board presentation.',
    start: '2026-07-22T15:00:00',
    end: '2026-07-22T16:00:00',
    isRecurring: false,
    timezone: 'America/Los_Angeles',
    color: '#7C3AED', // Purple
  },
  {
    id: 'seed-5',
    title: 'Doctor Appointment',
    description: 'Routine annual general physical checkup.',
    start: '2026-07-24T11:00:00',
    end: '2026-07-24T12:00:00',
    isRecurring: false,
    timezone: 'America/Los_Angeles',
    color: '#E11D48', // Rose
  }
];

export default function App() {
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [activeDate, setActiveDate] = useState<Date>(new Date('2026-07-21')); // Anchored around July 21, 2026
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<CalendarEvent | null>(null);
  const [selectedQuickDate, setSelectedQuickDate] = useState<Date | null>(null);
  
  // Conflict panel expansion
  const [isConflictPanelExpanded, setIsConflictPanelExpanded] = useState(true);
  const [selectedConflict, setSelectedConflict] = useState<Conflict | null>(null);

  // Load and save state in localStorage
  useEffect(() => {
    const saved = localStorage.getItem('ai_calendar_events');
    if (saved) {
      try {
        setEvents(JSON.parse(saved));
      } catch (e) {
        setEvents(SEED_EVENTS);
      }
    } else {
      setEvents(SEED_EVENTS);
      localStorage.setItem('ai_calendar_events', JSON.stringify(SEED_EVENTS));
    }

    const savedMsgs = localStorage.getItem('ai_calendar_messages');
    if (savedMsgs) {
      try {
        setMessages(JSON.parse(savedMsgs));
      } catch (e) {}
    }
  }, []);

  const saveEvents = (updated: CalendarEvent[]) => {
    setEvents(updated);
    localStorage.setItem('ai_calendar_events', JSON.stringify(updated));
  };

  const saveMessages = (updatedMsgs: ChatMessage[]) => {
    setMessages(updatedMsgs);
    localStorage.setItem('ai_calendar_messages', JSON.stringify(updatedMsgs));
  };

  // Get active date ranges for visibility
  const getActiveRange = () => {
    let startRange = new Date(activeDate);
    let endRange = new Date(activeDate);

    if (view === 'month') {
      startRange = new Date(activeDate.getFullYear(), activeDate.getMonth(), 1);
      startRange.setDate(startRange.getDate() - 7);
      endRange = new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, 0);
      endRange.setDate(endRange.getDate() + 7);
    } else if (view === 'week') {
      // Find Sunday of active date week
      const currentDay = activeDate.getDay();
      startRange = addDays(activeDate, -currentDay);
      endRange = addDays(startRange, 6);
    } else {
      startRange.setHours(0, 0, 0, 0);
      endRange.setHours(23, 59, 59, 999);
    }
    return { startRange, endRange };
  };

  const { startRange, endRange } = getActiveRange();
  const visibleEvents = expandRecurrences(events, startRange, endRange);
  const currentConflicts = detectConflicts(visibleEvents);

  // Navigation handlers
  const handlePrev = () => {
    const newDate = new Date(activeDate);
    if (view === 'month') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else if (view === 'week') {
      newDate.setDate(newDate.getDate() - 7);
    } else {
      newDate.setDate(newDate.getDate() - 1);
    }
    setActiveDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(activeDate);
    if (view === 'month') {
      newDate.setMonth(newDate.getMonth() + 1);
    } else if (view === 'week') {
      newDate.setDate(newDate.getDate() + 7);
    } else {
      newDate.setDate(newDate.getDate() + 1);
    }
    setActiveDate(newDate);
  };

  const handleToday = () => {
    setActiveDate(new Date('2026-07-21')); // Snap to our seed timeline center
  };

  const handleDayClick = (date: Date) => {
    setSelectedQuickDate(date);
    setEventToEdit(null);
    setIsModalOpen(true);
  };

  const handleEventClick = (event: CalendarEvent) => {
    setEventToEdit(event);
    setSelectedQuickDate(null);
    setIsModalOpen(true);
  };

  // CRUD events handoffs
  const handleSaveEvent = (saved: CalendarEvent) => {
    const index = events.findIndex((e) => e.id === saved.id);
    let updated: CalendarEvent[] = [];
    if (index >= 0) {
      updated = [...events];
      updated[index] = saved;
    } else {
      updated = [...events, saved];
    }
    saveEvents(updated);
  };

  const handleDeleteEvent = (id: string) => {
    const updated = events.filter((e) => e.id !== id);
    saveEvents(updated);
  };

  // AI Proposal Handlers
  const handleApproveProposal = (proposal: AiProposal, messageId: string) => {
    let updatedEvents = [...events];

    proposal.actions.forEach((act) => {
      if (act.type === 'ADD' && act.event) {
        const newEvent: CalendarEvent = {
          id: `ai-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          title: act.event.title || 'Untitled Event',
          description: act.event.description || '',
          start: act.event.start || '',
          end: act.event.end || '',
          isRecurring: !!act.event.isRecurring,
          rrule: act.event.rrule,
          timezone: act.event.timezone || 'America/Los_Angeles',
          color: act.event.color || '#4F46E5',
        };
        updatedEvents.push(newEvent);
      } 
      else if (act.type === 'UPDATE' && act.eventId && act.event) {
        const idx = updatedEvents.findIndex((e) => e.id === act.eventId);
        if (idx >= 0) {
          updatedEvents[idx] = {
            ...updatedEvents[idx],
            ...act.event,
          };
        }
      } 
      else if (act.type === 'DELETE' && act.eventId) {
        updatedEvents = updatedEvents.filter((e) => e.id !== act.eventId);
      }
    });

    saveEvents(updatedEvents);

    // Update chatbot messages state to toggle proposal card UI
    const updatedMsgs = messages.map((m) => {
      if (m.id === messageId) {
        return { ...m, isPendingApproval: false, isApproved: true };
      }
      return m;
    });
    saveMessages(updatedMsgs);
  };

  const handleRejectProposal = (messageId: string) => {
    const updatedMsgs = messages.map((m) => {
      if (m.id === messageId) {
        return { ...m, isPendingApproval: false, isRejected: true };
      }
      return m;
    });
    saveMessages(updatedMsgs);
  };

  // Auto-resolve helper for standard conflicts
  const handleAutoResolve = (conflict: Conflict, suggestion: { start: string, end: string }) => {
    // We will reschedule event B (Strategy Prep) to the recommended slot
    const updated = events.map((e) => {
      // Match base ID without virtual occurrence string suffixes
      const baseIdB = conflict.eventB.id.split('-occ-')[0];
      if (e.id === baseIdB) {
        return {
          ...e,
          start: suggestion.start,
          end: suggestion.end,
        };
      }
      return e;
    });

    saveEvents(updated);
    setSelectedConflict(null);
  };

  // Title string generator based on active view and date
  const getHeaderTitle = () => {
    const monthName = activeDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (view === 'month') return monthName;
    if (view === 'day') {
      return activeDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
    }
    // Week view
    const weekDays = getWeekGrid(activeDate);
    const first = weekDays[0];
    const last = weekDays[6];
    if (first.getMonth() === last.getMonth()) {
      return `${first.toLocaleDateString(undefined, { month: 'long' })} ${first.getFullYear()}`;
    }
    return `${first.toLocaleDateString(undefined, { month: 'short' })} - ${last.toLocaleDateString(undefined, { month: 'short' })} ${last.getFullYear()}`;
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans flex flex-col overflow-hidden">
      
      {/* Top Main Navigation Header */}
      <header className="bg-white border-b border-slate-100 px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-3xs z-30 shrink-0">
        
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-sm font-semibold">
            <span className="text-white font-bold text-sm italic">C</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900">Chronos AI</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest leading-none mt-0.5">Semantic Scheduling</p>
          </div>
        </div>

        {/* Date navigators */}
        <div className="flex items-center gap-3">
          <button 
            onClick={handleToday}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md active:scale-95 transition-all cursor-pointer shadow-3xs"
          >
            Today
          </button>
          
          <div className="flex items-center bg-white border border-slate-200 rounded-md p-0.5 shadow-3xs">
            <button 
              onClick={handlePrev}
              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button 
              onClick={handleNext}
              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="text-left ml-2">
            <p className="text-sm font-semibold text-slate-900">{getHeaderTitle()}</p>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest leading-none mt-0.5">GMT-08:00 Pacific Time</p>
          </div>
        </div>

        {/* View togglers & action */}
        <div className="flex items-center gap-3">
          <nav className="flex bg-slate-50 p-1 rounded-md border border-slate-200">
            {(['day', 'week', 'month'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-4 py-1.5 text-xs font-medium rounded transition-all cursor-pointer ${
                  view === v 
                    ? 'bg-white shadow-xs border border-slate-200 text-slate-950 font-semibold' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </nav>

          <button
            onClick={() => {
              setEventToEdit(null);
              setSelectedQuickDate(new Date('2026-07-21'));
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md active:scale-95 transition-all cursor-pointer shadow-sm uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Event
          </button>
        </div>

      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col lg:flex-row relative overflow-hidden">
        
        {/* Calendar Canvas Area */}
        <main className="flex-1 p-6 flex flex-col gap-6 overflow-y-auto">
          
          {/* Real-time Schedule Overlaps / Conflict Warning Panel */}
          {currentConflicts.length > 0 && (
            <div className="bg-white border border-amber-200/80 rounded-2xl overflow-hidden shadow-xs">
              <div 
                onClick={() => setIsConflictPanelExpanded(!isConflictPanelExpanded)}
                className="flex items-center justify-between px-5 py-3.5 bg-amber-50/40 border-b border-neutral-100 cursor-pointer select-none"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse shrink-0" />
                  <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    Smart Conflict Resolution ({currentConflicts.length} schedules overlap)
                  </span>
                </div>
                <span className="text-xs font-semibold text-neutral-500 underline hover:text-neutral-700">
                  {isConflictPanelExpanded ? 'Collapse' : 'Expand'}
                </span>
              </div>

              {isConflictPanelExpanded && (
                <div className="p-5 space-y-4">
                  <div className="text-xs text-neutral-600 leading-relaxed font-medium">
                    The Chronos engine detected overlapping timings. Select a conflict pair to automatically check for optimal non-overlapping free time slots and auto-resolve instantly.
                  </div>
                  
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    {currentConflicts.map((c, idx) => (
                      <div
                        key={idx}
                        onClick={() => setSelectedConflict(c)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                          selectedConflict === c 
                            ? 'bg-neutral-900 border-neutral-900 text-white shadow-md' 
                            : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            Overlap Error
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                            selectedConflict === c ? 'bg-neutral-800 text-white' : 'bg-neutral-200 text-neutral-600'
                          }`}>
                            {c.timeString.split(' ')[1]}
                          </span>
                        </div>
                        <div className="text-xs font-semibold truncate">
                          "{c.eventA.title}" <span className="text-[10px] font-normal text-neutral-400">vs</span> "{c.eventB.title}"
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Recommendations layout for selected conflict */}
                  {selectedConflict && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-3"
                    >
                      <h4 className="text-xs font-bold text-neutral-700 flex items-center gap-1.5 uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                        AI-Suggested Alternative Time Slots
                      </h4>
                      <p className="text-[11px] text-neutral-500 font-medium">
                        Based on existing commitments, these slots are fully conflict-free for rescheduled event <strong>"{selectedConflict.eventB.title}"</strong>:
                      </p>

                      <div className="grid sm:grid-cols-3 gap-2">
                        {suggestAlternativeSlots(
                          new Date(selectedConflict.eventB.start),
                          new Date(selectedConflict.eventB.end).getTime() - new Date(selectedConflict.eventB.start).getTime(),
                          visibleEvents
                        ).map((slot, sIdx) => {
                          const sTime = new Date(slot.start);
                          const eTime = new Date(slot.end);
                          return (
                            <button
                              key={sIdx}
                              onClick={() => handleAutoResolve(selectedConflict, slot)}
                              className="p-2 bg-white border border-neutral-200 hover:border-neutral-900 rounded-lg text-left text-xs font-medium hover:bg-neutral-50/50 transition-all cursor-pointer text-neutral-700 hover:text-neutral-900 group shadow-3xs flex flex-col justify-between"
                            >
                              <div className="font-bold text-neutral-800 text-[10px] uppercase tracking-wider">
                                {sTime.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                              </div>
                              <div className="flex items-center gap-1 mt-1 text-neutral-500 group-hover:text-indigo-600">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  {formatLocalTime(sTime)} - {formatLocalTime(eTime)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Core Multi-view Calendar Grid Component */}
          <div className="flex-1 flex flex-col">
            <CalendarGrid
              view={view}
              activeDate={activeDate}
              events={events}
              onEventClick={handleEventClick}
              onDayClick={handleDayClick}
            />
          </div>

        </main>

        {/* Embedded AI Assistant Chat Panel Sidebar */}
        <AiSidebar
          existingEvents={events}
          activeDate={activeDate}
          messages={messages}
          setMessages={setMessages}
          onApproveProposal={handleApproveProposal}
          onRejectProposal={handleRejectProposal}
        />

      </div>

      {/* Manual Add/Edit Dialog modal */}
      <EventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
        eventToEdit={eventToEdit}
        selectedDate={selectedQuickDate}
        allEvents={events}
      />

      {/* Tooltip Bar (Architecture Reference) */}
      <footer className="h-10 bg-slate-900 text-slate-400 text-[10px] flex items-center px-6 gap-6 shrink-0 select-none">
        <div className="flex gap-2 items-center">
          <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
          <span className="uppercase font-bold tracking-tighter">Schema v1.4 Connected</span>
        </div>
        <div className="opacity-40 font-mono hidden sm:block">EVENT_PAYLOAD {"{ \"id\": \"uid_928\", \"rrule\": \"FREQ=WEEKLY;BYDAY=TH\" }"}</div>
        <div className="ml-auto flex gap-4 uppercase font-bold tracking-widest">
          <span>UTC-08</span>
          <span className="text-white">System Online</span>
        </div>
      </footer>

    </div>
  );
}
