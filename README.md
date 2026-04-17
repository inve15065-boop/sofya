# Sofya AI - Mentor for Girls

A secure, real-world AI mentoring platform for girls with emotional support and guidance.

## Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Get Your Gemini API Key
- Go to https://makersuite.google.com/app/apikey
- Create a new API key
- Copy it

### 3. Configure Environment
Create a `.env` file in the root directory:
```
GEMINI_API_KEY=your_api_key_here
PORT=3000
```

### 4. Start the Server
```bash
npm start
```

The app will be available at `http://localhost:3000`

## Features

✅ Secure backend API (API key never exposed to frontend)
✅ Input validation & error handling
✅ Rate limiting (10 requests per minute)
✅ Extended context window (50 messages)
✅ Bilingual support (English & Amharic)
✅ Accessibility features (keyboard navigation, ARIA labels)
✅ Chat history stored locally

## Architecture

- **Frontend**: HTML/CSS/JavaScript (no API key exposure)
- **Backend**: Node.js + Express (secure API key handling)
- **AI**: Google Gemini API

## Deployment

For production:
1. Use environment variables for API key (never commit `.env`)
2. Deploy backend to a secure server (Heroku, AWS, etc.)
3. Update frontend API endpoint to your production server
4. Enable HTTPS
5. Add authentication for multi-user platform
