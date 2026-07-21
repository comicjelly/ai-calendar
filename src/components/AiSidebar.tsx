/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Sparkles, AlertCircle, Check, X, Calendar, Clock, RotateCcw, ArrowRight, CornerDownLeft
} from 'lucide-react';
import { CalendarEvent, ChatMessage, AiProposal } from '../types';
import { formatLocalDate } from '../utils/calendar';

interface AiSidebarProps {
  existingEvents: CalendarEvent[];
  activeDate: Date;
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onApproveProposal: (proposal: AiProposal, messageId: string) => void;
  onRejectProposal: (messageId: string) => void;
}

const QUICK_SUGGESTIONS = [
  'Add Design Sync tomorrow at 2 PM',
  'Block 1 hour for lunch daily at 12 PM',
  'Reschedule my team sync to Thursday morning',
  'Delete lunch block tomorrow',
];

export default function AiSidebar({
  existingEvents,
  activeDate,
  messages,
  setMessages,
  onApproveProposal,
  onRejectProposal,
}: AiSidebarProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the bottom of the chat when messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMessageId = `msg-user-${Date.now()}`;
    const newUserMessage: ChatMessage = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setInput('');
    setLoading(true);

    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // Get exact local time anchor including date and hours
      const localAnchor = new Date();
      
      const response = await fetch('/api/parse-command', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: textToSend,
          currentDate: localAnchor.toISOString(),
          timezone,
          existingEvents: existingEvents.map((e) => ({
            id: e.id,
            title: e.title,
            start: e.start,
            end: e.end,
            isRecurring: e.isRecurring,
            rrule: e.rrule,
          })),
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error');
      }

      const proposal: AiProposal = await response.json();

      const aiMessageId = `msg-ai-${Date.now()}`;
      const hasActions = proposal.actions && proposal.actions.length > 0;

      const newAiMessage: ChatMessage = {
        id: aiMessageId,
        sender: 'assistant',
        text: proposal.explanation || "I've processed your command.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        proposal: hasActions ? proposal : undefined,
        isPendingApproval: hasActions,
      };

      setMessages((prev) => [...prev, newAiMessage]);

    } catch (error: any) {
      console.error(error);
      const aiMessageId = `msg-ai-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: aiMessageId,
          sender: 'assistant',
          text: `Sorry, I ran into an error parsing that request: "${error.message || 'Unknown network error'}". Please check if your GEMINI_API_KEY is active.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion);
  };

  return (
    <div className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-150 bg-slate-50/50 flex flex-col h-[600px] lg:h-auto overflow-hidden">
      
      {/* Title Header */}
      <div className="px-5 py-4 border-b border-slate-100 bg-white flex items-center justify-between shadow-3xs">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded uppercase tracking-tighter">AI Assistant</span>
        </div>
        <div className="h-[1px] flex-grow bg-slate-200 ml-3"></div>
      </div>

      {/* Messages Thread Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
        {messages.length === 0 && (
          <div className="space-y-4 py-3">
            <div className="p-4 bg-white border border-slate-150 rounded-2xl text-slate-600 text-xs leading-relaxed shadow-3xs">
              <p className="font-semibold text-slate-800 mb-1 flex items-center gap-1">
                👋 Hello! I am your AI assistant.
              </p>
              Type or select a suggestion to schedule meetings, block recurring times, or adjust events naturally. I will parse your command and show you a proposal card to approve!
            </div>

            {/* Suggestions list */}
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                Suggested Commands
              </span>
              <div className="space-y-2">
                {QUICK_SUGGESTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSuggestionClick(s)}
                    className="w-full text-left p-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-xl hover:border-indigo-400 hover:bg-indigo-50/20 active:scale-98 transition-all cursor-pointer shadow-3xs"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1`}
              >
                <p className={`text-[11px] font-medium ml-1 uppercase ${isUser ? 'text-slate-400' : 'text-indigo-500'}`}>
                  {isUser ? 'YOU' : 'AURA AI'}
                </p>
                {/* Message text bubble */}
                <div
                  className={`max-w-[92%] px-4 py-2.5 rounded-2xl text-xs shadow-3xs ${
                    isUser
                      ? 'bg-slate-900 text-white rounded-tl-none font-medium'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-tl-none leading-relaxed'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 font-semibold px-1">
                  {msg.timestamp}
                </span>

                {/* AI Interactive Proposal Card */}
                {!isUser && msg.proposal && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mt-3 w-full bg-white border border-slate-200 rounded-2xl shadow-md overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                        Proposed Changes
                      </span>
                      {msg.isPendingApproval && (
                        <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                          Pending Approval
                        </span>
                      )}
                    </div>

                    {/* Proposed actions list */}
                    <div className="p-4 space-y-3.5 divide-y divide-slate-100">
                      {msg.proposal.actions.map((act, aIdx) => {
                        const isAdd = act.type === 'ADD';
                        const isUpdate = act.type === 'UPDATE';
                        const isDelete = act.type === 'DELETE';
                        
                        const start = act.event?.start ? new Date(act.event.start) : null;
                        const end = act.event?.end ? new Date(act.event.end) : null;

                        return (
                          <div key={aIdx} className={`text-xs ${aIdx > 0 ? 'pt-3' : ''}`}>
                            <div className="flex items-center gap-2 mb-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                  isAdd
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : isUpdate
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : 'bg-red-50 text-red-700 border border-red-200'
                                }`}
                              >
                                {act.type}
                              </span>
                              <span className="font-semibold text-slate-800">
                                {act.event?.title || 'Unknown Event'}
                              </span>
                            </div>

                            {/* Event properties info */}
                            {act.event && (
                              <div className="space-y-1.5 pl-2 border-l-2 border-slate-200 text-slate-500">
                                {start && end && (
                                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
                                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span>
                                      {start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                                    </span>
                                    <span className="text-slate-300">|</span>
                                    <span>
                                      {start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} - {end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                    </span>
                                  </div>
                                )}
                                {act.event.isRecurring && (
                                  <div className="flex items-center gap-1 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                                    <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                                    <span>Recurring: {act.event.rrule || 'FREQ=DAILY'}</span>
                                  </div>
                                )}
                                {act.event.description && (
                                  <div className="text-[10px] text-slate-400 font-medium truncate">
                                    {act.event.description}
                                  </div>
                                )}
                              </div>
                            )}

                            {isDelete && (
                              <div className="text-[11px] text-slate-500 italic pl-2 border-l-2 border-red-200">
                                This event will be removed from your calendar.
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Interactive Approve / Reject Bar */}
                    <div className="bg-slate-50 px-4 py-3 border-t border-slate-100">
                      {msg.isPendingApproval ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => onRejectProposal(msg.id)}
                            className="flex items-center justify-center gap-1 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-100 hover:text-slate-800 text-slate-600 text-xs font-semibold rounded-lg active:scale-95 transition-all cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                          <button
                            onClick={() => onApproveProposal(msg.proposal!, msg.id)}
                            className="flex items-center justify-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg active:scale-95 transition-all cursor-pointer shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 py-1 text-xs text-slate-500 font-semibold select-none">
                          {msg.isApproved ? (
                            <span className="text-emerald-700 flex items-center gap-1">
                              <Check className="w-4 h-4 bg-emerald-100 text-emerald-700 p-0.5 rounded-full" />
                              Changes Applied Successfully
                            </span>
                          ) : (
                            <span className="text-slate-400 flex items-center gap-1">
                              <X className="w-4 h-4 bg-slate-100 text-slate-400 p-0.5 rounded-full" />
                              Proposal Rejected
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {loading && (
          <div className="flex items-start">
            <div className="bg-white border border-slate-100 px-4 py-3.5 rounded-2xl rounded-tl-none shadow-3xs flex flex-col gap-2">
              <span className="text-xs text-slate-600 font-medium flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
                AI is parsing command...
              </span>
              <div className="flex gap-1.5 py-1 pl-1.5">
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input Form Bar */}
      <div className="p-4 bg-white border-t border-slate-200">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(input);
          }}
          className="relative flex items-center bg-white border border-slate-200 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 rounded-xl px-3 py-1.5 transition-all shadow-sm"
        >
          <input
            type="text"
            placeholder="Type a command..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden py-1.5 pr-8 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="absolute right-2 px-2 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-slate-200 disabled:text-slate-400 active:scale-95 transition-all cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
        <span className="text-[9px] text-slate-400 font-semibold block text-center mt-2.5 select-none">
          Press enter to submit • Simulating live local tz offset
        </span>
      </div>

    </div>
  );
}
