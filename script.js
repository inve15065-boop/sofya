// ============================================
// SOFYA AI - Frontend (Secure Backend)
// ============================================

// Rate limiting configuration (client-side for UX)
const RATE_LIMIT = {
    maxRequests: 30,
    windowMs: 60000,
    requests: [],
};

// Context window configuration
const CONTEXT_CONFIG = {
    maxMessages: 50,
    maxTokensPerMessage: 2000,
};

// ============================================
// DOM Elements
// ============================================
const chatMessages = document.getElementById('chat-messages');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const clearChatBtn = document.getElementById('clear-chat');
const newChatBtn = document.getElementById('new-chat');
const toggleHistoryBtn = document.getElementById('toggle-history');
const closeHistoryBtn = document.getElementById('close-history');
const historySidebar = document.querySelector('.chat-history-sidebar');
const historyList = document.getElementById('history-list');

// ============================================
// Chat History & State
// ============================================
let chatHistory = JSON.parse(localStorage.getItem('sofya_chat_history')) || [];
let chatSessions = JSON.parse(localStorage.getItem('sofya_chat_sessions')) || [];
let currentSessionId = localStorage.getItem('sofya_current_session') || null;
let isWaitingForResponse = false;

// System Prompt defining Sofya's personality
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

// ============================================
// Chat Session Management
// ============================================
function createNewSession() {
    // Clear current chat
    chatHistory = [];
    currentSessionId = null;
    localStorage.removeItem('sofya_chat_history');
    localStorage.removeItem('sofya_current_session');
    
    // Reset UI
    chatMessages.innerHTML = `
        <div class="message assistant animate-fade-in">
            <div class="message-content">
                Hello dear. I'm Sofya, your mentor and friend. How are you feeling today? I'm here to listen and guide you.
            </div>
        </div>
    `;
    
    userInput.focus();
    closeSidebar();
}

function saveSessionToHistory() {
    if (chatHistory.length < 2) return; // Need at least one exchange
    
    const sessionId = Date.now().toString();
    const firstUserMsg = chatHistory.find(msg => msg.role === 'user');
    const title = firstUserMsg ? firstUserMsg.content.substring(0, 40) : 'Chat';
    
    const session = {
        id: sessionId,
        title: title,
        messages: JSON.parse(JSON.stringify(chatHistory)),
        createdAt: new Date().toLocaleString(),
        timestamp: Date.now()
    };
    
    chatSessions.unshift(session);
    
    // Keep only last 50 sessions
    if (chatSessions.length > 50) {
        chatSessions = chatSessions.slice(0, 50);
    }
    
    localStorage.setItem('sofya_chat_sessions', JSON.stringify(chatSessions));
    console.log('Session saved:', session.title);
}

function loadSession(sessionId) {
    const session = chatSessions.find(s => s.id === sessionId);
    if (!session) return;
    
    // Save current before loading
    saveSessionToHistory();
    
    // Load selected session
    chatHistory = JSON.parse(JSON.stringify(session.messages));
    currentSessionId = sessionId;
    localStorage.setItem('sofya_chat_history', JSON.stringify(chatHistory));
    localStorage.setItem('sofya_current_session', currentSessionId);
    
    initChat();
    closeSidebar();
    console.log('Session loaded:', session.title);
}

function deleteSession(sessionId) {
    if (!confirm('Delete this chat?')) return;
    
    chatSessions = chatSessions.filter(s => s.id !== sessionId);
    localStorage.setItem('sofya_chat_sessions', JSON.stringify(chatSessions));
    
    if (currentSessionId === sessionId) {
        createNewSession();
    }
    
    renderHistoryList();
    console.log('Session deleted');
}

function renderHistoryList() {
    if (chatSessions.length === 0) {
        historyList.innerHTML = '<div class="history-empty">📭 No chats yet</div>';
        return;
    }
    
    historyList.innerHTML = chatSessions.map(session => `
        <div class="history-item" data-session-id="${session.id}">
            <div class="history-item-text">
                💬 ${session.title}
            </div>
            <button class="history-item-delete" onclick="event.stopPropagation(); deleteSession('${session.id}')">
                🗑️
            </button>
        </div>
    `).join('');
    
    // Add click handlers
    document.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => {
            loadSession(item.dataset.sessionId);
        });
    });
}

function openSidebar() {
    historySidebar.classList.add('open');
    renderHistoryList();
}

function closeSidebar() {
    historySidebar.classList.remove('open');
}

// ============================================
// STEP 1: INPUT VALIDATION
// ============================================
function validateInput(text) {
    if (!text || text.trim().length === 0) {
        return { valid: false, error: "Message cannot be empty" };
    }
    if (text.trim().length > 5000) {
        return { valid: false, error: "Message is too long (max 5000 characters)" };
    }
    return { valid: true };
}

// ============================================
// STEP 2: RATE LIMITING
// ============================================
function checkRateLimit() {
    const now = Date.now();
    
    // Remove old requests outside the window
    RATE_LIMIT.requests = RATE_LIMIT.requests.filter(
        time => now - time < RATE_LIMIT.windowMs
    );
    
    if (RATE_LIMIT.requests.length >= RATE_LIMIT.maxRequests) {
        return {
            limited: true,
            retryAfter: Math.ceil((RATE_LIMIT.requests[0] + RATE_LIMIT.windowMs - now) / 1000)
        };
    }
    
    RATE_LIMIT.requests.push(now);
    return { limited: false };
}

// ============================================
// STEP 3: CONTEXT WINDOW MANAGEMENT
// ============================================
function trimChatHistory() {
    if (chatHistory.length > CONTEXT_CONFIG.maxMessages) {
        chatHistory = chatHistory.slice(-CONTEXT_CONFIG.maxMessages);
        saveHistory();
    }
}

function saveHistory() {
    trimChatHistory();
    localStorage.setItem('sofya_chat_history', JSON.stringify(chatHistory));
}

// ============================================
// STEP 4: ACCESSIBILITY IMPROVEMENTS
// ============================================
function initAccessibility() {
    // Add ARIA labels
    userInput.setAttribute('aria-label', 'Message input field');
    sendBtn.setAttribute('aria-label', 'Send message');
    clearChatBtn.setAttribute('aria-label', 'Clear conversation history');
    chatMessages.setAttribute('role', 'log');
    chatMessages.setAttribute('aria-live', 'polite');
    chatMessages.setAttribute('aria-label', 'Chat messages');
}

// ============================================
// UI Functions
// ============================================
function initChat() {
    if (chatHistory.length > 0) {
        chatMessages.innerHTML = '';
        chatHistory.forEach(msg => {
            appendMessage(msg.role === 'user' ? 'user' : 'assistant', msg.content);
        });
    }
}

function appendMessage(role, text) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role} animate-fade-in`;
    msgDiv.setAttribute('role', 'article');
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerText = text;
    
    msgDiv.appendChild(contentDiv);
    chatMessages.appendChild(msgDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showTypingIndicator() {
    const indicator = document.createElement('div');
    indicator.className = 'typing-indicator assistant animate-fade-in';
    indicator.id = 'typing-indicator';
    indicator.setAttribute('aria-label', 'Sofya is typing');
    indicator.innerHTML = '<span></span><span></span><span></span>';
    chatMessages.appendChild(indicator);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typing-indicator');
    if (indicator) indicator.remove();
}

function isAmharic(text) {
    const amharicRegex = /[\u1200-\u137F]/;
    return amharicRegex.test(text);
}

// ============================================
// BACKEND API Call
// ============================================
async function callGemini(message) {
    // Check rate limit
    const rateLimitCheck = checkRateLimit();
    if (rateLimitCheck.limited) {
        removeTypingIndicator();
        appendMessage('assistant', `I'm getting a bit overwhelmed with requests. Please wait ${rateLimitCheck.retryAfter} seconds before sending another message.`);
        return;
    }

    showTypingIndicator();
    isWaitingForResponse = true;

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: message,
                history: chatHistory
            })
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('API Error:', data);
            throw new Error(data.error || 'Error communicating with server');
        }

        removeTypingIndicator();

        if (data.response) {
            // Save to history
            chatHistory.push({ role: 'user', content: message });
            chatHistory.push({ role: 'assistant', content: data.response });
            saveHistory();
            
            // Save to session after first exchange
            if (chatHistory.length === 2) {
                saveSessionToHistory();
            }

            appendMessage('assistant', data.response);
        } else {
            throw new Error('Unexpected response from server');
        }
    } catch (error) {
        console.error('Error:', error);
        removeTypingIndicator();
        
        let errorMsg = error.message;
        if (error.message.includes('429') || error.message.includes('rate')) {
            errorMsg = 'I need a moment to catch my breath. Please wait a few seconds before sending another message.';
        } else if (error.message.includes('quota') || error.message.includes('Quota')) {
            errorMsg = 'I\'ve reached my daily limit. Please try again tomorrow.';
        }
        
        appendMessage('assistant', `I'm sorry, I encountered an error: ${errorMsg}. Please try again.`);
    } finally {
        isWaitingForResponse = false;
    }
}

// ============================================
// Event Handlers
// ============================================
function handleSend() {
    const text = userInput.value.trim();
    
    // Validate input
    const validation = validateInput(text);
    if (!validation.valid) {
        console.warn(validation.error);
        return;
    }

    // Prevent duplicate sends while waiting
    if (isWaitingForResponse) {
        console.warn('Already waiting for a response');
        return;
    }

    appendMessage('user', text);
    userInput.value = '';
    userInput.style.height = 'auto';
    
    callGemini(text);
}

// Event Listeners
sendBtn.addEventListener('click', handleSend);

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
    }
});

// Auto-resize textarea
userInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

clearChatBtn.addEventListener('click', () => {
    if (confirm("Are you sure you want to clear our conversation?")) {
        chatHistory = [];
        localStorage.removeItem('sofya_chat_history');
        chatMessages.innerHTML = `
            <div class="message assistant animate-fade-in">
                <div class="message-content">
                    Hello dear. I'm Sofya, your mentor and friend. How are you feeling today? I'm here to listen and guide you.
                </div>
            </div>
        `;
    }
});

toggleHistoryBtn.addEventListener('click', openSidebar);
closeHistoryBtn.addEventListener('click', closeSidebar);

newChatBtn.addEventListener('click', () => {
    if (chatHistory.length > 0) {
        saveSessionToHistory();
    }
    createNewSession();
});

// Close sidebar when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.chat-history-sidebar') && 
        !e.target.closest('.history-toggle') &&
        historySidebar.classList.contains('open')) {
        closeSidebar();
    }
});

// ============================================
// Initialize App
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initAccessibility();
    initChat();
});
