/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini client (server-side only)
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Endpoint to parse natural language calendar commands
app.post('/api/parse-command', async (req, res) => {
  try {
    const { command, currentDate, timezone, existingEvents } = req.body;

    if (!apiKey) {
      return res.status(500).json({ 
        error: 'GEMINI_API_KEY is not configured in the server environment.' 
      });
    }

    if (!command) {
      return res.status(400).json({ error: 'Command is required.' });
    }

    // Prepare system instruction for the calendar parser
    const systemInstruction = `
You are an expert AI Calendar Assistant. Your job is to parse natural language instructions from the user and translate them into structured calendar actions (ADD, UPDATE, DELETE).

You will be given:
1. The user's natural language command.
2. The user's current date and time (ISO format) and timezone. Use this as the anchor for relative dates like "tomorrow", "next Monday", "this Thursday morning", etc.
3. A list of existing calendar events. You must look at this list to find matches if the user says "reschedule team sync", "delete lunch block", "move my 2pm meeting", etc.

Your output must be a JSON object conforming to the schema provided. 

Guidelines:
- If the user specifies "morning", default to 09:00:00 or 10:00:00. If "afternoon", default to 14:00:00 or 15:00:00. If "evening", default to 18:00:00 or 19:00:00.
- If the duration of an event is not specified, default to 1 hour.
- For "block 1 hour for lunch daily", create a recurring event (isRecurring: true) with RRULE: "FREQ=DAILY;INTERVAL=1" and start/end set to the next logical lunch time (e.g. 12:00:00 to 13:00:00).
- For weekly events, set RRULE: "FREQ=WEEKLY;BYDAY=..." where BYDAY can be MO, TU, WE, TH, FR, SA, SU.
- If rescheduling/moving an event, locate the matching event in the existingEvents array by matching its title, date, or time. Then output an UPDATE action targeting that event's id, with the new start/end times.
- If deleting an event, locate the matching event in existingEvents and output a DELETE action with the eventId.
- Ensure all start and end times are formatted as "YYYY-MM-DDTHH:mm:ss" without offset/timezone suffix, based on the user's timezone.
- Keep the description helpful and short. Assign appropriate modern, elegant hex color keys (e.g. "#4F46E5" for premium indigo, "#059669" for emerald, "#D97706" for amber, "#DC2626" for red, "#2563EB" for blue, "#7C3AED" for purple).

User context:
- Current date/time: ${currentDate}
- User Timezone: ${timezone}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: [
        {
          text: `
User Command: "${command}"

Existing Calendar Events:
${JSON.stringify(existingEvents, null, 2)}
`
        }
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['explanation', 'actions'],
          properties: {
            explanation: {
              type: Type.STRING,
              description: "A friendly, conversational explanation of the scheduling changes you parsed and are proposing."
            },
            actions: {
              type: Type.ARRAY,
              description: "The list of structured calendar changes to execute.",
              items: {
                type: Type.OBJECT,
                required: ['type'],
                properties: {
                  type: {
                    type: Type.STRING,
                    enum: ['ADD', 'UPDATE', 'DELETE'],
                    description: "The type of database/state action to apply."
                  },
                  eventId: {
                    type: Type.STRING,
                    description: "The ID of the existing event (required for UPDATE or DELETE actions)."
                  },
                  event: {
                    type: Type.OBJECT,
                    description: "The event properties to add or update.",
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      start: { 
                        type: Type.STRING, 
                        description: "ISO format YYYY-MM-DDTHH:mm:ss local time of the event start." 
                      },
                      end: { 
                        type: Type.STRING, 
                        description: "ISO format YYYY-MM-DDTHH:mm:ss local time of the event end." 
                      },
                      isRecurring: { type: Type.BOOLEAN },
                      rrule: { 
                        type: Type.STRING, 
                        description: "RRULE string if isRecurring is true, e.g. FREQ=DAILY;INTERVAL=1" 
                      },
                      timezone: { type: Type.STRING },
                      color: { type: Type.STRING, description: "A stylish hex color code, e.g. #4F46E5, #059669" }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error('Empty response from Gemini.');
    }

    const proposal = JSON.parse(resultText);
    res.json(proposal);

  } catch (error: any) {
    console.error('Error parsing command with Gemini:', error);
    res.status(500).json({ error: error.message || 'Failed to parse natural language command.' });
  }
});

// Configure Vite middleware or static serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
