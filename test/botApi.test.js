const assert = require("node:assert/strict");
const test = require("node:test");
const botApi = require("../lib/botApi");

const variableNames = [
    "NODE_ENV",
    "CONTEXT",
    "BOT_API_URL",
    "BOT_API_KEY",
    "DASHBOARD_API_KEY"
];

test("production requires a public HTTPS bot API and a sufficiently long key", async () => {
    const previous = Object.fromEntries(
        variableNames.map(name => [name, process.env[name]])
    );

    try {
        delete process.env.NODE_ENV;
        process.env.CONTEXT = "production";
        process.env.BOT_API_KEY = "x".repeat(32);
        delete process.env.DASHBOARD_API_KEY;
        delete process.env.BOT_API_URL;
        await assert.rejects(
            botApi.getOverview(),
            /BOT_API_URL must be configured/
        );

        process.env.BOT_API_URL = "http://api.example.com";
        await assert.rejects(botApi.getOverview(), /public HTTPS URL/);

        process.env.BOT_API_URL = "https://localhost";
        await assert.rejects(botApi.getOverview(), /public HTTPS URL/);

        process.env.BOT_API_URL = "https://api.example.com";
        process.env.BOT_API_KEY = "short";
        await assert.rejects(
            botApi.getOverview(),
            /DASHBOARD_API_KEY must be at least 32 bytes/
        );
    } finally {
        variableNames.forEach(name => {
            if (previous[name] === undefined) delete process.env[name];
            else process.env[name] = previous[name];
        });
    }
});
