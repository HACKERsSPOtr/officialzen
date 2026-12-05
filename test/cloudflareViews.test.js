const assert = require("node:assert/strict");
const test = require("node:test");

const views = import("../cloudflare/compiledViews.mjs");

test("precompiled views preserve EJS escaping", async () => {
    const { renderView } = await views;
    const html = renderView("pages/landing", {
        title: "<Dashboard>",
        oauthConfigured: false,
        inviteUrl: null
    });

    assert.match(html, /&lt;Dashboard&gt;/);
});

test("precompiled views resolve nested partials", async () => {
    const { renderView } = await views;
    const html = renderView("pages/templates", {
        title: "Templates",
        user: { id: "123", username: "tester", global_name: "Tester" },
        guild: { id: "456", name: "Guild" },
        guilds: [{ id: "456", name: "Guild" }],
        channels: [],
        templates: [],
        botEnabled: false,
        published: false
    });

    assert.match(html, /\/servers\/456\/announcements/);
});
