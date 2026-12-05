const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds } = require("../lib/discordGuilds");
const {
    DEFAULT_WELCOME_SETTINGS
} = require("../lib/welcomeSettings");

const router = express.Router();

function isOptionalHttpUrl(value) {
    if (value === "") return true;
    if (typeof value !== "string" || value.length > 2048) return false;

    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (error) {
        return false;
    }
}

router.get("/servers/:guildId/welcome", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    try {
        const guilds = await getManageableGuilds(req.session.discordAccessToken);
        const guild = guilds.find(item => item.id === req.params.guildId);
        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const botStatus = await botApi.getGuild(guild.id);
        const [welcomeData, channels] = botStatus.installed
            ? await Promise.all([
                botApi.getWelcomeSettings(guild.id),
                botStatus.enabled ? botApi.getGuildChannels(guild.id) : []
            ])
            : [null, []];

        return res.render("pages/welcome", {
            title: "Welcome Messages | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            settings: welcomeData ? welcomeData.settings : {
                channelId: "",
                ...DEFAULT_WELCOME_SETTINGS,
                enabled: true
            },
            channels: channels.filter(channel =>
                channel.type === 0 || channel.type === 5
            ),
            botInstalled: botStatus.installed,
            botEnabled: Boolean(botStatus.installed && botStatus.enabled),
            featureEnabled: Boolean(welcomeData && welcomeData.featureEnabled),
            saved: req.query.saved === "1"
        });
    } catch (error) {
        console.error("Welcome settings page error:", error);
        return res.status(503).send("Could not load welcome settings.");
    }
});

router.post("/servers/:guildId/welcome", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const {
        channelId,
        contentTemplate,
        titleTemplate,
        descriptionTemplate,
        backgroundUrl,
        color
    } = req.body;

    if (
        typeof channelId !== "string" ||
        !/^\d{17,20}$/.test(channelId) ||
        typeof contentTemplate !== "string" ||
        contentTemplate.length > 2000 ||
        typeof titleTemplate !== "string" ||
        !titleTemplate.trim() ||
        titleTemplate.length > 256 ||
        typeof descriptionTemplate !== "string" ||
        !descriptionTemplate.trim() ||
        descriptionTemplate.length > 4000 ||
        !isOptionalHttpUrl(backgroundUrl) ||
        typeof color !== "string" ||
        !/^#[0-9a-fA-F]{6}$/.test(color)
    ) {
        return res.status(400).send("Please check the welcome message settings.");
    }

    try {
        const guilds = await getManageableGuilds(req.session.discordAccessToken);
        const guild = guilds.find(item => item.id === req.params.guildId);
        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const botStatus = await botApi.getGuild(guild.id);
        if (!botStatus.installed || !botStatus.enabled) {
            return res.status(403).send("OFFICIAL ZEN must be installed and enabled in this server.");
        }

        const channels = await botApi.getGuildChannels(guild.id);
        if (!channels.some(channel =>
            channel.id === channelId &&
            (channel.type === 0 || channel.type === 5)
        )) {
            return res.status(400).send("Choose a text or announcement channel.");
        }

        await botApi.saveWelcomeSettings(guild.id, {
            channelId,
            contentTemplate,
            titleTemplate: titleTemplate.trim(),
            descriptionTemplate: descriptionTemplate.trim(),
            backgroundUrl,
            color: Number.parseInt(color.slice(1), 16),
            enabled: req.body.enabled === "true",
            updatedBy: req.session.discordUser.id
        });

        return res.redirect(303, `/servers/${guild.id}/welcome?saved=1`);
    } catch (error) {
        console.error("Welcome settings save error:", error);
        const status = [400, 403, 404].includes(error.status)
            ? error.status
            : 502;
        const message = [400, 403, 404].includes(error.status)
            ? error.message
            : "Could not save welcome settings.";
        return res.status(status).send(message);
    }
});

module.exports = router;
