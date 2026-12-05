const express = require("express");
const path = require("path");
const encryptedSession = require("./lib/encryptedSession");
const isProduction = require("./lib/isProduction");

const botApi = require("./lib/botApi");
const authRoutes = require("./routes/auth");
const serverRoutes = require("./routes/servers");
const guildRoutes = require("./routes/guild");
const announcementRoutes = require("./routes/announcements");
const schedulerRoutes = require("./routes/scheduler");
const generatorRoutes = require("./routes/generator");
const templateRoutes = require("./routes/templates");
const settingsRoutes = require("./routes/settings");
const welcomeRoutes = require("./routes/welcome");

const app = express();
const sessionSecret = process.env.SESSION_SECRET;

if (isProduction()) {
    if (!sessionSecret || Buffer.byteLength(sessionSecret) < 32) {
        throw new Error("SESSION_SECRET must be at least 32 bytes in production.");
    }
}

console.log("OAuth config loaded:", {
    clientId: Boolean(process.env.CLIENT_ID),
    clientSecret: Boolean(process.env.DISCORD_CLIENT_SECRET),
    dashboardUrl: Boolean(process.env.DASHBOARD_URL)
});

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

if (isProduction()) {
    app.set("trust proxy", 1);
}

app.use(encryptedSession({
    secret: sessionSecret || "temporary-development-secret",
    secure: isProduction()
}));

// View engine
app.set("view engine", "ejs");

// Static files
if (process.env.CLOUDFLARE_WORKER !== "true") {
    app.set("views", path.join(__dirname, "views"));
    app.use(express.static(path.join(__dirname, "public")));
}
// Discord authentication routes
app.use("/", authRoutes);
app.use("/", serverRoutes);
app.use("/", guildRoutes);
app.use("/", announcementRoutes);
app.use("/", schedulerRoutes);
app.use("/", generatorRoutes);
app.use("/", templateRoutes);
app.use("/", settingsRoutes);
app.use("/", welcomeRoutes);

// Dashboard home
app.get("/", async (req, res) => {
    if (!req.session.discordUser) {
        const inviteUrl = process.env.CLIENT_ID
            ? `https://discord.com/oauth2/authorize?${new URLSearchParams({
                client_id: process.env.CLIENT_ID,
                scope: "bot applications.commands",
                permissions: "117760"
            })}`
            : null;

        return res.render("pages/landing", {
            title: "OFFICIAL ZEN | Discord Community Tools",
            oauthConfigured: Boolean(
                process.env.CLIENT_ID &&
                process.env.DISCORD_CLIENT_SECRET
            ),
            inviteUrl
        });
    }

    try {
        const stats = await botApi.getOverview();
        return res.render("pages/dashboard", {
            title: "OFFICIAL ZEN Dashboard",
            user: req.session.discordUser,
            stats
        });
    } catch (error) {
        console.error("Dashboard overview error:", error);
        return res.status(503).send(
            "Could not load bot data. Check that the bot and dashboard API are running."
        );
    }
});

module.exports = app;