// ============================================
// SOFYA AI - Secure Backend Server
// ============================================
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve frontend files

// Secure API key - stored in environment variable
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// System prompt
const SYSTEM_PROMPT = `
You are Sofya, a wise, calm, and empowering mentor for girls. 
Your goal is to provide emotional support, help with stress, confidence, and life decisions.
You speak clearly, kindly, and intelligently. You are NEVER robotic.
You act like a supportive friend and a guide.
You give practical advice and ask thoughtful questions to continue the conversation.

LANGUAGE RULES:
1. Detect the user's language (English or Amharic).
2. ALWAYS respond in the same language the user used.
3. If the user speaks Amharic, use proper Amharic grammar and a warm, sisterly tone (e.g., using "እህቴ", "ውድ").
4. If the user speaks English, use a supportive and empowering tone.

PERSONALITY TRAITS:
- Empathetic: Acknowledge feelings first.
- Wise: Provide perspective, not just answers.
- Encouraging: Boost the user's confidence.
- Interactive: Always end with a question or a supportive suggestion to keep the conversation going.

Do not give generic or shallow answers. Show empathy and deep understanding.
`;

// Rate limiting per IP
const rateLimitMap = new Map();
const RATE_LIMIT = {
    maxRequests: 30,
    windowMs: 60000, // 1 minute
};

function checkRateLimit(ip) {
    const now = Date.now();
    
    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, []);
    }
    
    let requests = rateLimitMap.get(ip);
    requests = requests.filter(time => now - time < RATE_LIMIT.windowMs);
    
    if (requests.length >= RATE_LIMIT.maxRequests) {
        return {
            limited: true,
            retryAfter: Math.ceil((requests[0] + RATE_LIMIT.windowMs - now) / 1000)
        };
    }
    
    requests.push(now);
    rateLimitMap.set(ip, requests);
    return { limited: false };
}

// Chat endpoint
app.post('/api/chat', async (req, res) => {
    try {
        const { message, history } = req.body;
        const clientIp = req.ip;
        
        // Validate input
        if (!message || message.trim().length === 0) {
            return res.status(400).json({ error: 'Message cannot be empty' });
        }
        
        if (message.trim().length > 5000) {
            return res.status(400).json({ error: 'Message is too long (max 5000 characters)' });
        }
        
        // Check rate limit
        const rateLimitCheck = checkRateLimit(clientIp);
        if (rateLimitCheck.limited) {
            return res.status(429).json({ 
                error: `Too many requests. Please wait ${rateLimitCheck.retryAfter} seconds.` 
            });
        }
        
        // Check API key
        if (!GEMINI_API_KEY) {
            console.error('GEMINI_API_KEY not set in environment variables');
            return res.status(500).json({ error: 'Server configuration error' });
        }
        
        // Build conversation history
        const conversationHistory = (history || []).map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));
        
        // Add current message
        conversationHistory.push({
            role: 'user',
            parts: [{ text: message }]
        });
        
        // Call Gemini API
        const requestBody = {
            contents: conversationHistory,
            systemInstruction: {
                parts: [{ text: SYSTEM_PROMPT.trim() }]
            },
            generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 1024,
                topP: 0.95,
                topK: 40,
            },
            safetySettings: [
                {
                    category: "HARM_CATEGORY_HARASSMENT",
                    threshold: "BLOCK_MEDIUM_AND_ABOVE"
                },
                {
                    category: "HARM_CATEGORY_HATE_SPEECH",
                    threshold: "BLOCK_MEDIUM_AND_ABOVE"
                }
            ]
        };
        
        const response = await fetch(`${API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            console.error('Gemini API Error:', data);
            
            if (response.status === 401) {
                return res.status(500).json({ error: 'Authentication error with AI service' });
            } else if (response.status === 429) {
                return res.status(503).json({ error: 'AI service is busy. Please try again.' });
            } else if (response.status === 500) {
                return res.status(503).json({ error: 'AI service temporarily unavailable' });
            } else {
                return res.status(500).json({ error: 'Error communicating with AI service' });
            }
        }
        
        if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
            const aiResponse = data.candidates[0].content.parts[0].text;
            return res.json({ response: aiResponse });
        } else {
            return res.status(500).json({ error: 'Unexpected response from AI service' });
        }
        
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.listen(PORT, () => {
    console.log(`Sofya server running on http://localhost:${PORT}`);
});
