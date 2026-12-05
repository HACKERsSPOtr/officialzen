const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds } = require("../lib/discordGuilds");
const templates = require("../lib/announcementTemplates");

const router = express.Router();

function isOptionalHttpUrl(value) {
    if (!value) return true;
    if (typeof value !== "string" || value.length > 2048) return false;

    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (error) {
        return false;
    }
}

router.get("/servers/:guildId/templates", async (req, res) => {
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
        const channels = botStatus.installed && botStatus.enabled
            ? await botApi.getGuildChannels(guild.id)
            : [];

        return res.render("pages/templates", {
            title: "Announcement Templates | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            channels: channels.filter(channel =>
                channel.type === 0 || channel.type === 5
            ),
            templates: Object.entries(templates).map(([key, value]) => ({
                key,
                ...value
            })),
            botEnabled: botStatus.installed && botStatus.enabled,
            published: req.query.published === "1"
        });
    } catch (error) {
        console.error("Announcement templates page error:", error);
        return res.status(503).send("Could not open announcement templates.");
    }
});

router.post("/servers/:guildId/templates", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const { type, channelId, title, description, image, mention } = req.body;
    const template = typeof type === "string" &&
        Object.prototype.hasOwnProperty.call(templates, type)
        ? templates[type]
        : null;

    if (
        !template ||
        typeof channelId !== "string" ||
        typeof title !== "string" ||
        typeof description !== "string" ||
        !title.trim() ||
        !description.trim() ||
        title.trim().length + template.emoji.length + 1 > 256 ||
        description.trim().length > 3500 ||
        !isOptionalHttpUrl(image) ||
        !["none", "everyone", "here"].includes(mention || "none")
    ) {
        return res.status(400).send("Please check the template announcement fields.");
    }

    try {
        const guilds = await getManageableGuilds(req.session.discordAccessToken);
        const guild = guilds.find(item => item.id === req.params.guildId);
        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const channels = await botApi.getGuildChannels(guild.id);
        if (!channels.some(channel =>
            channel.id === channelId &&
            (channel.type === 0 || channel.type === 5)
        )) {
            return res.status(400).send("Choose a text or announcement channel.");
        }

        await botApi.publishAnnouncement({
            guildId: guild.id,
            channelId,
            authorId: req.session.discordUser.id,
            title: `${template.emoji} ${title.trim()}`,
            description: description.trim(),
            image,
            footer: template.footer,
            color: 0x9B59B6,
            mention: mention || "none"
        });

        return res.redirect(303, `/servers/${guild.id}/templates?published=1`);
    } catch (error) {
        console.error("Template announcement publish error:", error);
        const status = [400, 403, 404].includes(error.status)
            ? error.status
            : 502;
        return res.status(status).send("Could not publish the template announcement.");
    }
});

module.exports = router;
