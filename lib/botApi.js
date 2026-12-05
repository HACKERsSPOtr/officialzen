const isProduction = require("./isProduction");

function getApiConfig() {
    if (isProduction() && !process.env.BOT_API_URL) {
        throw new Error("BOT_API_URL must be configured with a public HTTPS URL in production.");
    }

    const baseUrl = process.env.BOT_API_URL ||
        `http://127.0.0.1:${process.env.DASHBOARD_API_PORT || 3010}`;
    const apiKey = process.env.BOT_API_KEY || process.env.DASHBOARD_API_KEY;

    if (!baseUrl || !apiKey) {
        throw new Error("DASHBOARD_API_KEY must be configured.");
    }
    if (Buffer.byteLength(apiKey) < 32) {
        throw new Error("DASHBOARD_API_KEY must be at least 32 bytes long.");
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(baseUrl);
    } catch (error) {
        throw new Error("BOT_API_URL must be a valid HTTP(S) URL.");
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("BOT_API_URL must use HTTP or HTTPS.");
    }

    const isLoopback = ["127.0.0.1", "localhost", "[::1]"].includes(
        parsedUrl.hostname.toLowerCase()
    );
    if (isProduction() && (parsedUrl.protocol !== "https:" || isLoopback)) {
        throw new Error("BOT_API_URL must use a public HTTPS URL in production.");
    }

    return {
        baseUrl: baseUrl.replace(/\/+$/, ""),
        apiKey
    };
}

async function request(path, options) {
    const { baseUrl, apiKey } = getApiConfig();
    const response = await fetch(`${baseUrl}/api/dashboard${path}`, {
        ...options,
        headers: {
            "x-dashboard-api-key": apiKey,
            ...(options && options.headers)
        }
    });

    const responseText = await response.text();
    let body;
    if (responseText) {
        try {
            body = JSON.parse(responseText);
        } catch (error) {
            if (!response.ok) {
                throw new Error(
                    `Bot API request failed (${response.status}) with a non-JSON response.`
                );
            }
            throw new Error(`Bot API returned an invalid response (${response.status}).`);
        }
    } else if (response.ok) {
        throw new Error(`Bot API returned an empty response (${response.status}).`);
    }

    if (!response.ok) {
        const error = new Error(
            (body && typeof body === "object" && body.error) ||
            `Bot API request failed (${response.status}).`
        );
        error.status = response.status;
        throw error;
    }

    return body;
}

module.exports = {
    getOverview() {
        return request("/overview");
    },
    getGuilds(userId) {
        const query = new URLSearchParams({ userId });
        return request(`/guilds?${query}`);
    },
    getGuild(guildId) {
        return request(`/guilds/${encodeURIComponent(guildId)}`);
    },
    getGuildChannels(guildId) {
        return request(`/guilds/${encodeURIComponent(guildId)}/channels`);
    },
    getWelcomeSettings(guildId) {
        return request(`/guilds/${encodeURIComponent(guildId)}/welcome`);
    },
    saveWelcomeSettings(guildId, payload) {
        return request(`/guilds/${encodeURIComponent(guildId)}/welcome`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
        });
    },
    publishAnnouncement(payload) {
        return request("/announcements", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
        });
    },
    scheduleAnnouncement(payload) {
        return request("/scheduled-announcements", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
        });
    },
    generateImage(payload) {
        return request("/generate-image", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
        });
    }
};
