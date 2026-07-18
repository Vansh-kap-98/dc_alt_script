const { Client } = require('discord.js-selfbot-v13');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
require('dotenv').config();

// ==================== ERROR CATCHERS ====================
// These will prevent the bot from silently crashing/exiting
process.on('unhandledRejection', (reason, promise) => {
    console.error('[FATAL] Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('[FATAL] Uncaught Exception:', err);
});
// ========================================================

puppeteer.use(StealthPlugin());
const client = new Client();

// ==================== CONFIGURATION ====================
const GUILD_ID = '1489991901846176056'; 
const TARGET_CHANNEL_ID = '1497788704415285430';
const CHANNEL_URL = `https://discord.com/channels/${GUILD_ID}/${TARGET_CHANNEL_ID}`;

const BOT_IDS = {
    DISCODUS: '1159147139960676422',  
    DS_ME: '493224032167002123',      
    DISCORDFY: '1232810296884854879'  
};
// =======================================================

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

client.on('ready', async () => {
    console.log(`[SYSTEM] Automation Engine Active. Logged in as: ${client.user.tag}`);
    
    // Execute the loop immediately on startup
    runMasterSequence();
    
    // Repeat every 2 hours
    setInterval(runMasterSequence, 7300000);
});

async function runMasterSequence() {
    try {
        const channel = await client.channels.fetch(TARGET_CHANNEL_ID);
        if (!channel) {
            console.error("[ERROR] Target channel not found.");
            return;
        }

        console.log(`\n[${new Date().toLocaleTimeString()}] === Starting Master Bump Sequence ===`);

        // 🤖 PHASE 1: Fast API execution for the 3 working bots
        console.log("Triggering Discodus /bump...");
        try { await channel.sendSlash(BOT_IDS.DISCODUS, 'bump'); } catch (e) { console.log("Discodus skipped."); }
        await delay(5000);

        console.log("Triggering DS.ME /bump...");
        try { await channel.sendSlash(BOT_IDS.DS_ME, 'bump'); } catch (e) { console.log("DS.ME skipped."); }
        await delay(5000);

        console.log("Triggering Discordfy /vote...");
        try { await channel.sendSlash(BOT_IDS.DISCORDFY, 'vote'); } catch (e) { console.log("Discordfy skipped."); }
        await delay(5000);

        // 🌐 PHASE 2: Stealth Browser execution ONLY for Disboard
        await runDisboardBrowserBump();

        console.log(`[${new Date().toLocaleTimeString()}] === Sequence Finished. Sleeping for 2 hours ===`);
    } catch (globalError) {
        console.error("[ERROR] Critical failure in loop execution:", globalError);
    }
}

async function runDisboardBrowserBump() {
    console.log("Booting Stealth Browser for Disboard...");
    const browser = await puppeteer.launch({ 
        headless: true, // Keep true for background processing
        args: ['--no-sandbox', '--disable-setuid-sandbox'] 
    });

    try {
        const page = await browser.newPage();
        
        // Load Discord and inject authentication token
        // CHANGED: Removed networkidle2, added 60s timeout
        await page.goto('https://discord.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
        
        await page.evaluate((token) => {
            const iframe = document.createElement('iframe');
            document.body.appendChild(iframe);
            iframe.contentWindow.localStorage.setItem('token', `"${token}"`);
        }, process.env.ACCOUNT_TOKEN);

        // Go directly to the chat channel
        // CHANGED: Removed networkidle2, added 60s timeout
        await page.goto(CHANNEL_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
        
        // Wait for the message input area to load securely
        const textBoxSelector = 'div[role="textbox"]';
        await page.waitForSelector(textBoxSelector, { timeout: 30000 }); // Extended to 30s
        
        await page.focus(textBoxSelector);
        await page.click(textBoxSelector);
        await delay(1000);

        console.log("Typing /bump command...");
        await page.keyboard.type('/bump', { delay: 100 });
        await delay(3000); // Wait for the autocomplete DOM to fully render

        console.log("Calculating Disboard's position in the autocomplete list...");
        
        // Find exactly which position Disboard is sitting at in the list
        const targetIndex = await page.evaluate(() => {
            const options = Array.from(document.querySelectorAll('[role="option"]'));
            return options.findIndex(opt => opt.innerText.toLowerCase().includes('disboard'));
        });

        if (targetIndex === -1) {
            console.log("[WARNING] Could not find Disboard in the autocomplete list.");
            return; 
        }

        console.log(`Disboard found at position ${targetIndex + 1}. Navigating with arrow keys...`);

        // Discord automatically highlights the first option (index 0).
        // We press the Down Arrow key exactly enough times to reach Disboard.
        for (let i = 0; i < targetIndex; i++) {
            await page.keyboard.press('ArrowDown');
            await delay(300); // Human-like pause between key presses
        }

        await delay(500);

        // Press ENTER once to select Disboard and lock it into the text box
        console.log("Locking in Disboard command...");
        await page.keyboard.press('Enter');
        await delay(1500); // Wait for Discord UI to register the selection

        // Press ENTER a second time to actually send the command to the channel
        console.log("Firing command...");
        await page.keyboard.press('Enter');
        await delay(3000); 
        
        console.log("Disboard slash interaction successfully submitted.");

    } catch (error) {
        console.error("[Disboard Browser Error]:", error.message);
    } finally {
        await browser.close();
        console.log("Stealth Browser closed.");
    }
}
// ==================== INITIALIZATION ====================
if (!process.env.ACCOUNT_TOKEN) {
    console.error("[CRITICAL ERROR] Missing ACCOUNT_TOKEN inside your .env file!");
    console.log("The script will now exit because it cannot log in.");
} else {
    console.log("Connecting to Discord...");
    client.login(process.env.ACCOUNT_TOKEN).catch(err => {
        console.error("[CRITICAL ERROR] API connection failed. Token might be invalid:", err.message);
    });
}