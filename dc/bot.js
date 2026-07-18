const { Client } = require('discord.js-selfbot-v13');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
require('dotenv').config();

// ==================== ERROR CATCHERS ====================
process.on('unhandledRejection', (reason, promise) => {
    console.error('[FATAL] Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('[FATAL] Uncaught Exception:', err);
});
// ========================================================

puppeteer.use(StealthPlugin());

// ==================== CONFIGURATION ====================
const GUILD_ID = process.env.GUILD_ID || '1489991901846176056';
const TARGET_CHANNEL_ID = process.env.TARGET_CHANNEL_ID || '1497788704415285430';
const CHANNEL_URL = `https://discord.com/channels/${GUILD_ID}/${TARGET_CHANNEL_ID}`;

const BOT_IDS = {
    DISCODUS: process.env.DISCODUS_BOT_ID || '1159147139960676422',
    DS_ME: process.env.DS_ME_BOT_ID || '493224032167002123',
    DISCORDFY: process.env.DISCORDFY_BOT_ID || '1232810296884854879'
};

const BUMP_INTERVAL_MS = process.env.BUMP_INTERVAL_MS ? parseInt(process.env.BUMP_INTERVAL_MS) : 7300000; // 2 hours + buffer
// =======================================================

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

class BumpBot {
    constructor(logCallback = console.log) {
        this.client = new Client({
            // Disable automatic reconnection
            ws: {
                properties: {
                    $browser: 'Discord iOS',
                    $device: 'iOS',
                    $os: 'iOS'
                }
            }
        });
        this.isRunning = false;
        this.intervalId = null;
        this.logCallback = logCallback;
        this.browser = null;
        this.currentSequence = null;
    }

    log(message) {
        const timestamp = new Date().toLocaleTimeString();
        const formatted = `[${timestamp}] ${message}`;
        this.logCallback(formatted);
    }

    async start() {
        if (this.isRunning) {
            this.log('[WARN] Bot is already running');
            return { success: false, message: 'Bot is already running' };
        }

        if (!process.env.ACCOUNT_TOKEN) {
            this.log('[CRITICAL ERROR] Missing ACCOUNT_TOKEN in .env file!');
            return { success: false, message: 'Missing ACCOUNT_TOKEN in .env' };
        }

        this.isRunning = true;
        this.log('[SYSTEM] Starting bot...');

        try {
            // Set up Discord client event handlers
            this.setupClientEvents();
            
            // Login to Discord
            await this.client.login(process.env.ACCOUNT_TOKEN);
            
            this.log('[SYSTEM] Bot started successfully');
            return { success: true, message: 'Bot started successfully' };
        } catch (error) {
            this.isRunning = false;
            this.log(`[ERROR] Failed to start bot: ${error.message}`);
            return { success: false, message: error.message };
        }
    }

    setupClientEvents() {
        this.client.on('ready', async () => {
            // Check if bot was stopped before ready event fired
            if (!this.isRunning) {
                this.log('[SYSTEM] Bot was stopped before ready event, skipping initialization');
                return;
            }
            
            this.log(`[SYSTEM] Automation Engine Active. Logged in as: ${this.client.user.tag}`);
            
            // Execute immediately on startup
            await this.runMasterSequence();
            
            // Set up interval for every 2 hours
            this.intervalId = setInterval(() => {
                this.runMasterSequence();
            }, BUMP_INTERVAL_MS);
        });

        this.client.on('error', (error) => {
            this.log(`[ERROR] Discord client error: ${error.message}`);
        });
    }

    async stop() {
        if (!this.isRunning) {
            this.log('[WARN] Bot is not running');
            return { success: false, message: 'Bot is not running' };
        }

        this.log('[SYSTEM] Stopping bot...');
        this.isRunning = false;

        // Clear the interval immediately
        if (this.intervalId) {
            this.log('[SYSTEM] Clearing interval...');
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        // Remove all event listeners to prevent any further events
        this.client.removeAllListeners();

        // Close browser if open
        if (this.browser) {
            try {
                await this.browser.close();
                this.browser = null;
            } catch (e) {
                this.log(`[WARN] Error closing browser: ${e.message}`);
            }
        }

        // Destroy Discord client
        try {
            this.log('[SYSTEM] Destroying Discord client...');
            await this.client.destroy();
            this.log('[SYSTEM] Discord client destroyed');
        } catch (e) {
            this.log(`[WARN] Error destroying client: ${e.message}`);
        }

        this.log('[SYSTEM] Bot stopped successfully');
        return { success: true, message: 'Bot stopped successfully' };
    }

    getStatus() {
        return {
            isRunning: this.isRunning,
            loggedIn: this.client.isReady(),
            user: this.client.user ? this.client.user.tag : null,
            uptime: this.intervalId ? 'Running' : 'Stopped'
        };
    }

    async runMasterSequence() {
        if (!this.isRunning) {
            this.log('[SYSTEM] Bot stopped, skipping bump sequence');
            return;
        }

        try {
            const channel = await this.client.channels.fetch(TARGET_CHANNEL_ID);
            if (!channel) {
                this.log("[ERROR] Target channel not found.");
                return;
            }

            this.log(`\n=== Starting Master Bump Sequence ===`);

            // 🤖 PHASE 1: Fast API execution for the 3 working bots
            if (!this.isRunning) return;
            this.log("Triggering Discodus /bump...");
            try { await channel.sendSlash(BOT_IDS.DISCODUS, 'bump'); } catch (e) { this.log("Discodus skipped."); }
            await delay(5000);

            if (!this.isRunning) return;
            this.log("Triggering DS.ME /bump...");
            try { await channel.sendSlash(BOT_IDS.DS_ME, 'bump'); } catch (e) { this.log("DS.ME skipped."); }
            await delay(5000);

            if (!this.isRunning) return;
            this.log("Triggering Discordfy /vote...");
            try { await channel.sendSlash(BOT_IDS.DISCORDFY, 'vote'); } catch (e) { this.log("Discordfy skipped."); }
            await delay(5000);

            // 🌐 PHASE 2: Stealth Browser execution ONLY for Disboard
            if (!this.isRunning) return;
            await this.runDisboardBrowserBump();

            if (!this.isRunning) return;
            this.log(`=== Sequence Finished. Sleeping for 2 hours ===`);
        } catch (globalError) {
            this.log(`[ERROR] Critical failure in loop execution: ${globalError.message}`);
        }
    }

    async runDisboardBrowserBump() {
        if (!this.isRunning) return;
        this.log("Booting Stealth Browser for Disboard...");
        
        try {
            this.browser = await puppeteer.launch({ 
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox'] 
            });

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            const page = await this.browser.newPage();
            
            // Load Discord and inject authentication token
            await page.goto('https://discord.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
            
            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            await page.evaluate((token) => {
                const iframe = document.createElement('iframe');
                document.body.appendChild(iframe);
                iframe.contentWindow.localStorage.setItem('token', `"${token}"`);
            }, process.env.ACCOUNT_TOKEN);

            // Go directly to the chat channel
            await page.goto(CHANNEL_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
            
            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            // Wait for the message input area to load securely
            const textBoxSelector = 'div[role="textbox"]';
            await page.waitForSelector(textBoxSelector, { timeout: 30000 });
            
            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            await page.focus(textBoxSelector);
            await page.click(textBoxSelector);
            await delay(1000);

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log("Typing /bump command...");
            await page.keyboard.type('/bump', { delay: 100 });
            await delay(3000);

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log("Calculating Disboard's position in the autocomplete list...");
            
            const targetIndex = await page.evaluate(() => {
                const options = Array.from(document.querySelectorAll('[role="option"]'));
                return options.findIndex(opt => opt.innerText.toLowerCase().includes('disboard'));
            });

            if (targetIndex === -1) {
                this.log("[WARNING] Could not find Disboard in the autocomplete list.");
                return; 
            }

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log(`Disboard found at position ${targetIndex + 1}. Navigating with arrow keys...`);

            for (let i = 0; i < targetIndex; i++) {
                if (!this.isRunning) {
                    await this.browser.close();
                    this.browser = null;
                    return;
                }
                await page.keyboard.press('ArrowDown');
                await delay(300);
            }

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            await delay(500);

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log("Locking in Disboard command...");
            await page.keyboard.press('Enter');
            await delay(1500);

            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log("Firing command...");
            await page.keyboard.press('Enter');
            await delay(3000);
            
            if (!this.isRunning) {
                await this.browser.close();
                this.browser = null;
                return;
            }

            this.log("Disboard slash interaction successfully submitted.");

        } catch (error) {
            this.log(`[Disboard Browser Error]: ${error.message}`);
        } finally {
            if (this.browser) {
                await this.browser.close();
                this.browser = null;
                this.log("Stealth Browser closed.");
            }
        }
    }
}

module.exports = BumpBot;