/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { CalendarEvent, Conflict } from '../types';
import { 
  formatLocalDate, 
  formatLocalTime, 
  getMonthGrid, 
  getWeekGrid, 
  expandRecurrences, 
  detectConflicts 
} from '../utils/calendar';
import { Clock, AlertTriangle, RefreshCw } from 'lucide-react';

interface CalendarGridProps {
  view: 'day' | 'week' | 'month';
  activeDate: Date;
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onDayClick: (date: Date) => void;
}

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 7:00 AM to 10:00 PM

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarGrid({
  view,
  activeDate,
  events,
  onEventClick,
  onDayClick,
}: CalendarGridProps) {
  const todayStr = formatLocalDate(new Date());

  // Expand recurring events for the active view range
  const getActiveRange = () => {
    let startRange = new Date(activeDate);
    let endRange = new Date(activeDate);

    if (view === 'month') {
      startRange = new Date(activeDate.getFullYear(), activeDate.getMonth(), 1);
      // Look back a few days and forward a few days to capture grid overflow
      startRange.setDate(startRange.getDate() - 7);
      endRange = new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, 0);
      endRange.setDate(endRange.getDate() + 7);
    } else if (view === 'week') {
      const days = getWeekGrid(activeDate);
      startRange = days[0];
      endRange = days[6];
    } else {
      // Day view
      startRange.setHours(0, 0, 0, 0);
      endRange.setHours(23, 59, 59, 999);
    }
    return { startRange, endRange };
  };

  const { startRange, endRange } = getActiveRange();
  const visibleEvents = expandRecurrences(events, startRange, endRange);
  const conflicts = detectConflicts(visibleEvents);

  // Check if a specific virtual event ID is in conflict
  const isConflicted = (eventId: string) => {
    return conflicts.some(
      (c) => c.eventA.id === eventId || c.eventB.id === eventId
    );
  };

  // Render Month View
  const renderMonthView = () => {
    const year = activeDate.getFullYear();
    const month = activeDate.getMonth();
    const gridDays = getMonthGrid(year, month);

    return (
      <div className="flex flex-col h-full min-h-[600px] border border-slate-100 rounded-xl overflow-hidden bg-white shadow-xs">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-slate-150 bg-slate-50/50">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Day Cells */}
        <div className="grid grid-cols-7 flex-1 divide-x divide-y divide-slate-100">
          {gridDays.map((day, idx) => {
            const dayStr = formatLocalDate(day);
            const isCurrentMonth = day.getMonth() === month;
            const isToday = dayStr === todayStr;
            const dayEvents = visibleEvents.filter((e) => e.start.startsWith(dayStr));

            return (
              <div
                key={idx}
                onClick={() => onDayClick(day)}
                className={`min-h-[100px] p-2 flex flex-col group hover:bg-slate-50/50 transition-colors cursor-pointer select-none relative ${
                  isCurrentMonth ? 'bg-white' : 'bg-slate-50/30 text-slate-400'
                }`}
              >
                {/* Date Number Label */}
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 text-sm font-medium rounded-full transition-colors ${
                      isToday
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-700 group-hover:bg-slate-100'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                  
                  {dayEvents.some(e => isConflicted(e.id)) && (
                    <AlertTriangle className="w-4 h-4 text-amber-500 mr-1" title="Schedule overlap detected" />
                  )}
                </div>

                {/* Day events pills */}
                <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[85px] scrollbar-thin">
                  {dayEvents.slice(0, 4).map((event) => {
                    const conflicted = isConflicted(event.id);
                    return (
                      <div
                        key={event.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Find original event representation to edit
                          const baseId = event.id.split('-occ-')[0];
                          const original = events.find((x) => x.id === baseId);
                          if (original) onEventClick(original);
                        }}
                        style={{ borderLeftColor: event.color || '#4F46E5' }}
                        className={`text-xs px-2 py-1 border-l-3 bg-slate-50 rounded-r-md truncate text-slate-700 font-medium hover:brightness-95 hover:shadow-xs active:scale-98 transition-all flex items-center justify-between ${
                          conflicted ? 'bg-amber-50/60 border-l-amber-500' : ''
                        }`}
                      >
                        <span className="truncate flex-1">{event.title}</span>
                        {event.isRecurring && (
                          <RefreshCw className="w-2.5 h-2.5 text-slate-400 shrink-0 ml-1" />
                        )}
                      </div>
                    );
                  })}
                  {dayEvents.length > 4 && (
                    <div className="text-[10px] text-slate-400 pl-1.5 font-medium">
                      + {dayEvents.length - 4} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Render Day & Week Timeline layouts
  const renderTimelineView = () => {
    const days = view === 'week' ? getWeekGrid(activeDate) : [activeDate];
    const hourHeight = 62; // px per hour slot

    return (
      <div className="flex flex-col h-full min-h-[650px] border border-slate-100 rounded-xl overflow-hidden bg-white shadow-xs">
        {/* Grid Header */}
        <div className={`grid ${view === 'week' ? 'grid-cols-[60px_repeat(7,1fr)]' : 'grid-cols-[60px_1fr]'} border-b border-slate-100 bg-slate-50/50 z-10`}>
          {/* Hour corner cell */}
          <div className="border-r border-slate-100 flex items-center justify-center">
            <Clock className="w-4 h-4 text-slate-400" />
          </div>

          {/* Days headers */}
          {days.map((day, idx) => {
            const dayStr = formatLocalDate(day);
            const isToday = dayStr === todayStr;
            const weekdayName = WEEKDAYS[day.getDay()];

            return (
              <div
                key={idx}
                onClick={() => onDayClick(day)}
                className={`py-3 text-center border-r border-slate-100 last:border-r-0 cursor-pointer select-none hover:bg-slate-50/30 transition-colors ${
                  isToday ? 'bg-slate-50/50' : ''
                }`}
              >
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-0.5">
                  {weekdayName}
                </div>
                <div
                  className={`inline-flex items-center justify-center w-7 h-7 text-base font-semibold rounded-full ${
                    isToday ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700'
                  }`}
                >
                  {day.getDate()}
                </div>
              </div>
            );
          })}
        </div>

        {/* Grid Body Timeline */}
        <div className="flex-1 overflow-y-auto max-h-[600px] relative scrollbar-thin">
          <div className={`grid ${view === 'week' ? 'grid-cols-[60px_repeat(7,1fr)]' : 'grid-cols-[60px_1fr]'} divide-x divide-slate-100 h-full`}>
            
            {/* Hour labels (Left Column) */}
            <div className="bg-slate-50/30 divide-y divide-slate-100/60 select-none">
              {HOURS.map((hour) => {
                const displayHour = hour > 12 ? hour - 12 : hour;
                const ampm = hour >= 12 ? 'PM' : 'AM';
                return (
                  <div
                    key={hour}
                    style={{ height: `${hourHeight}px` }}
                    className="pr-2 text-right text-[10px] font-bold text-slate-400 pt-1 border-r border-slate-100"
                  >
                    {displayHour} {ampm}
                  </div>
                );
              })}
            </div>

            {/* Daily Grid Columns */}
            {days.map((day, colIdx) => {
              const dayStr = formatLocalDate(day);
              const dayEvents = visibleEvents.filter((e) => e.start.startsWith(dayStr));

              return (
                <div
                  key={colIdx}
                  onClick={(e) => {
                    // Quick add event based on click location
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickY = e.clientY - rect.top;
                    const clickedHour = Math.floor(clickY / hourHeight) + 7;
                    const dateToSet = new Date(day);
                    dateToSet.setHours(clickedHour, 0, 0, 0);
                    onDayClick(dateToSet);
                  }}
                  style={{ height: `${HOURS.length * hourHeight}px` }}
                  className="relative border-r border-slate-100 last:border-r-0 hover:bg-slate-50/10 transition-colors cursor-crosshair select-none"
                >
                  {/* Subtle horizontal hour row helper lines */}
                  {HOURS.map((_, hIdx) => (
                    <div
                      key={hIdx}
                      style={{
                        top: `${hIdx * hourHeight}px`,
                        height: `${hourHeight}px`,
                      }}
                      className="absolute left-0 right-0 border-b border-slate-100/40 pointer-events-none"
                    />
                  ))}

                  {/* Absolute positioned event blocks */}
                  {dayEvents.map((event) => {
                    const sDate = new Date(event.start);
                    const eDate = new Date(event.end);

                    const startHour = sDate.getHours() + sDate.getMinutes() / 60;
                    const endHour = eDate.getHours() + eDate.getMinutes() / 60;

                    // Compute geometric absolute bounds on timeline (clamped to 7 AM - 11 PM)
                    const clampStart = Math.max(7, Math.min(23, startHour));
                    const clampEnd = Math.max(7, Math.min(23, endHour));
                    
                    const topPos = (clampStart - 7) * hourHeight;
                    const heightPos = (clampEnd - clampStart) * hourHeight;

                    // If event lasts shorter than 30 mins, scale it minimum height
                    const minHeight = Math.max(24, heightPos);

                    const conflicted = isConflicted(event.id);

                    return (
                      <motion.div
                        key={event.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const baseId = event.id.split('-occ-')[0];
                          const original = events.find((x) => x.id === baseId);
                          if (original) onEventClick(original);
                        }}
                        style={{
                          top: `${topPos}px`,
                          height: `${minHeight}px`,
                          borderLeftColor: event.color || '#4F46E5',
                        }}
                        className={`absolute left-1 right-1 px-2.5 py-1.5 border-l-3 bg-slate-50 hover:brightness-95 active:scale-99 transition-all rounded-md shadow-2xs overflow-hidden flex flex-col justify-between cursor-pointer group ${
                          conflicted 
                            ? 'bg-amber-50/90 border-l-amber-500 hover:bg-amber-100/90' 
                            : 'hover:bg-slate-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-semibold text-slate-800 truncate leading-tight">
                              {event.title}
                            </span>
                            <div className="flex gap-1 shrink-0 ml-1.5">
                              {event.isRecurring && (
                                <RefreshCw className="w-3 h-3 text-slate-400 group-hover:text-slate-600" />
                              )}
                              {conflicted && (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                              )}
                            </div>
                          </div>
                          {minHeight > 45 && event.description && (
                            <p className="text-[10px] text-slate-500 truncate mt-0.5 leading-normal font-medium">
                              {event.description}
                            </p>
                          )}
                        </div>
                        {minHeight > 36 && (
                          <span className="text-[9px] font-bold text-slate-400 shrink-0 select-none">
                            {formatLocalTime(sDate)} - {formatLocalTime(eDate)}
                          </span>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1">
      {view === 'month' ? renderMonthView() : renderTimelineView()}
    </div>
  );
}
