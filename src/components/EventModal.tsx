/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, RotateCcw, Trash2, AlertTriangle, Check } from 'lucide-react';
import { CalendarEvent } from '../types';
import { isOverlapping } from '../utils/calendar';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete?: (id: string) => void;
  eventToEdit?: CalendarEvent | null;
  selectedDate?: Date | null;
  allEvents: CalendarEvent[];
}

const PRESET_COLORS = [
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Blue', value: '#2563EB' },
  { name: 'Amber', value: '#D97706' },
  { name: 'Red', value: '#DC2626' },
  { name: 'Purple', value: '#7C3AED' },
  { name: 'Rose', value: '#E11D48' },
];

export default function EventModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  eventToEdit,
  selectedDate,
  allEvents,
}: EventModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDateStr, setStartDateStr] = useState('');
  const [startTimeStr, setStartTimeStr] = useState('');
  const [endDateStr, setEndDateStr] = useState('');
  const [endTimeStr, setEndTimeStr] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [freq, setFreq] = useState<'DAILY' | 'WEEKLY'>('DAILY');
  const [color, setColor] = useState('#4F46E5');
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (eventToEdit) {
        setTitle(eventToEdit.title);
        setDescription(eventToEdit.description || '');
        const sDate = new Date(eventToEdit.start);
        const eDate = new Date(eventToEdit.end);
        
        setStartDateStr(sDate.toISOString().split('T')[0]);
        setStartTimeStr(sDate.toTimeString().split(' ')[0].substring(0, 5));
        setEndDateStr(eDate.toISOString().split('T')[0]);
        setEndTimeStr(eDate.toTimeString().split(' ')[0].substring(0, 5));
        
        setIsRecurring(eventToEdit.isRecurring);
        if (eventToEdit.rrule && eventToEdit.rrule.includes('WEEKLY')) {
          setFreq('WEEKLY');
        } else {
          setFreq('DAILY');
        }
        setColor(eventToEdit.color || '#4F46E5');
      } else {
        // Create new event
        setTitle('');
        setDescription('');
        const now = selectedDate ? new Date(selectedDate) : new Date();
        // Default to next nearest hour
        now.setMinutes(0, 0, 0);
        const startIso = now.toISOString().split('T')[0];
        setStartDateStr(startIso);
        setStartTimeStr('10:00');
        
        setEndDateStr(startIso);
        setEndTimeStr('11:00');
        
        setIsRecurring(false);
        setFreq('DAILY');
        setColor('#4F46E5');
      }
    }
  }, [isOpen, eventToEdit, selectedDate]);

  // Real-time conflict warning check
  useEffect(() => {
    if (!startDateStr || !startTimeStr || !endDateStr || !endTimeStr) {
      setConflictWarning(null);
      return;
    }

    const currentStartIso = `${startDateStr}T${startTimeStr}:00`;
    const currentEndIso = `${endDateStr}T${endTimeStr}:00`;

    // Check if start is after end
    if (new Date(currentStartIso).getTime() >= new Date(currentEndIso).getTime()) {
      setConflictWarning('Start time must be strictly before end time.');
      return;
    }

    // Find any overlapping event
    let conflictFound: CalendarEvent | null = null;
    for (const ev of allEvents) {
      // Don't compare with the event being edited
      if (eventToEdit && ev.id === eventToEdit.id) continue;
      
      if (isOverlapping(currentStartIso, currentEndIso, ev.start, ev.end)) {
        conflictFound = ev;
        break;
      }
    }

    if (conflictFound) {
      setConflictWarning(`Overlaps with existing event: "${conflictFound.title}"`);
    } else {
      setConflictWarning(null);
    }
  }, [startDateStr, startTimeStr, endDateStr, endTimeStr, allEvents, eventToEdit]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const startIso = `${startDateStr}T${startTimeStr}:00`;
    const endIso = `${endDateStr}T${endTimeStr}:00`;

    const rrule = isRecurring 
      ? `FREQ=${freq};INTERVAL=1` 
      : undefined;

    const savedEvent: CalendarEvent = {
      id: eventToEdit?.id || `manual-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      start: startIso,
      end: endIso,
      isRecurring,
      rrule,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      color,
    };

    onSave(savedEvent);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden bg-white rounded-2xl shadow-xl border border-neutral-100 transition-all duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-neutral-50 border-b border-neutral-100">
          <h2 className="text-lg font-medium text-neutral-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            {eventToEdit ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button 
            onClick={onClose}
            className="p-1 rounded-full text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
              Event Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Design Sync"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-neutral-900 placeholder-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all text-sm"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
              Description / Location
            </label>
            <textarea
              placeholder="Add details, notes, or link..."
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 text-neutral-900 placeholder-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all text-sm resize-none"
            />
          </div>

          {/* Start Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDateStr}
                onChange={(e) => {
                  setStartDateStr(e.target.value);
                  // Sync end date if it is before start date
                  if (new Date(e.target.value) > new Date(endDateStr)) {
                    setEndDateStr(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
                Start Time
              </label>
              <div className="relative">
                <input
                  type="time"
                  required
                  value={startTimeStr}
                  onChange={(e) => setStartTimeStr(e.target.value)}
                  className="w-full px-3 py-2 text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white text-sm"
                />
              </div>
            </div>
          </div>

          {/* End Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDateStr}
                onChange={(e) => setEndDateStr(e.target.value)}
                className="w-full px-3 py-2 text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1.5">
                End Time
              </label>
              <input
                type="time"
                required
                value={endTimeStr}
                onChange={(e) => setEndTimeStr(e.target.value)}
                className="w-full px-3 py-2 text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-indigo-500 focus:bg-white text-sm"
              />
            </div>
          </div>

          {/* Recurrence Rule */}
          <div className="p-3.5 bg-neutral-50 border border-neutral-150 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-neutral-700 flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-neutral-500" />
                Recurring Event
              </span>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 text-indigo-600 border-neutral-300 rounded-sm focus:ring-indigo-500"
              />
            </div>
            {isRecurring && (
              <div className="flex gap-4 pt-1 border-t border-neutral-200/50">
                <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
                  <input
                    type="radio"
                    name="freq"
                    checked={freq === 'DAILY'}
                    onChange={() => setFreq('DAILY')}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  Daily
                </label>
                <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
                  <input
                    type="radio"
                    name="freq"
                    checked={freq === 'WEEKLY'}
                    onChange={() => setFreq('WEEKLY')}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  Weekly
                </label>
              </div>
            )}
          </div>

          {/* Color Selection */}
          <div>
            <label className="block text-xs font-medium text-neutral-500 uppercase tracking-wider mb-2">
              Color Tag
            </label>
            <div className="flex flex-wrap gap-2.5">
              {PRESET_COLORS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setColor(preset.value)}
                  style={{ backgroundColor: preset.value }}
                  className="w-7 h-7 rounded-full flex items-center justify-center border-2 border-transparent hover:scale-110 active:scale-95 transition-all cursor-pointer relative"
                >
                  {color === preset.value && (
                    <Check className="w-4 h-4 text-white drop-shadow-xs" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Conflict Warning Indicator */}
          {conflictWarning && (
            <div className="flex gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs leading-normal animate-pulse">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Overlap Detected: </span>
                {conflictWarning}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
            {eventToEdit && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(eventToEdit.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-neutral-600 hover:text-neutral-800 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!!conflictWarning && conflictWarning.includes('must be strictly')}
                className="px-4.5 py-2 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                {eventToEdit ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
}
