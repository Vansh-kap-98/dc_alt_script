const express = require('express');
const path = require('path');
const BumpBot = require('./bot');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple token-based auth (in production, use proper OAuth)
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'change-me-in-production';

function authMiddleware(req, res, next) {
    const token = req.headers['x-admin-token'] || req.query.token;
    if (token !== ADMIN_TOKEN) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
}

// Bot instance
let bot = null;
let logs = [];
const MAX_LOGS = 100;

function addLog(message) {
    const timestamp = new Date().toISOString();
    logs.push(`[${timestamp}] ${message}`);
    if (logs.length > MAX_LOGS) logs.shift();
    originalLog(message);
}

// Override console.log to capture logs
const originalLog = console.log;
console.log = (...args) => {
    addLog(args.join(' '));
    originalLog.apply(console, args);
};

const originalError = console.error;
console.error = (...args) => {
    addLog('[ERROR] ' + args.join(' '));
    originalError.apply(console, args);
};

// Bot control functions
async function startBot() {
    if (bot) {
        addLog('Bot is already running');
        return { success: false, message: 'Bot is already running' };
    }

    if (!process.env.ACCOUNT_TOKEN) {
        addLog('[CRITICAL ERROR] Missing ACCOUNT_TOKEN in .env file!');
        return { success: false, message: 'Missing ACCOUNT_TOKEN in .env' };
    }

    try {
        addLog('Starting bot...');
        bot = new BumpBot();
        
        // Start the bot (handles login and sets up ready event)
        const result = await bot.start();
        if (!result.success) {
            bot = null;
            return result;
        }
        
        addLog('Bot started successfully. Running every 2 hours.');
        return { success: true, message: 'Bot started successfully' };
    } catch (err) {
        addLog(`[ERROR] Failed to start bot: ${err.message}`);
        bot = null;
        return { success: false, message: `Failed to start bot: ${err.message}` };
    }
}

async function stopBot() {
    if (!bot) {
        return { success: false, message: 'Bot is not running' };
    }

    try {
        addLog('Stopping bot...');
        
        // Use bot's stop method which handles cleanup
        const result = await bot.stop();
        
        bot = null;
        addLog('Bot stopped successfully');
        return { success: true, message: 'Bot stopped successfully' };
    } catch (err) {
        addLog(`[ERROR] Failed to stop bot: ${err.message}`);
        return { success: false, message: `Failed to stop bot: ${err.message}` };
    }
}

function getStatus() {
    if (bot) {
        const botStatus = bot.getStatus();
        return {
            running: botStatus.isRunning,
            uptime: botStatus.uptime,
            lastLog: logs[logs.length - 1] || 'No logs yet',
            user: botStatus.user,
            loggedIn: botStatus.loggedIn
        };
    }
    return {
        running: false,
        uptime: 'Stopped',
        lastLog: logs[logs.length - 1] || 'No logs yet'
    };
}

// API Routes
app.get('/api/status', authMiddleware, (req, res) => {
    res.json(getStatus());
});

app.get('/api/logs', authMiddleware, (req, res) => {
    res.json({ logs });
});

app.post('/api/start', authMiddleware, async (req, res) => {
    const result = await startBot();
    res.json(result);
});

app.post('/api/stop', authMiddleware, async (req, res) => {
    const result = await stopBot();
    res.json(result);
});

app.post('/api/restart', authMiddleware, async (req, res) => {
    await stopBot();
    const result = await startBot();
    res.json(result);
});

// Serve the web UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check (for Cloud Run)
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', botRunning: !!bot });
});

// Start server
app.listen(PORT, () => {
    addLog(`Server running on port ${PORT}`);
    addLog(`Web UI: http://localhost:${PORT}`);
    if (ADMIN_TOKEN === 'change-me-in-production') {
        addLog('WARNING: Using default ADMIN_TOKEN - set ADMIN_TOKEN in .env for production!');
    }
});

module.exports = { app, startBot, stopBot, getStatus };