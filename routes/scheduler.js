const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds, getManageableGuild } = require("../lib/discordGuilds");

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

function isFutureIsoDate(value) {
    if (typeof value !== "string") return false;

    const date = new Date(value);
    return !Number.isNaN(date.getTime()) &&
        date.toISOString() === value &&
        date > new Date();
}

router.get("/servers/:guildId/scheduler", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const { guildId } = req.params;

    try {
        const guilds = await getManageableGuilds(req.session.discordAccessToken);
        const guild = guilds.find(item => item.id === guildId);

        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const allChannels = await botApi.getGuildChannels(guildId);
        const channels = allChannels.filter(channel =>
            channel.type === 0 || channel.type === 5
        );

        return res.render("pages/scheduler", {
            title: "Scheduler | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            channels,
            scheduled: req.query.scheduled === "1"
        });
    } catch (error) {
        console.error("Scheduler page error:", error);
        return res.status(500).send("Could not open the scheduler.");
    }
});

router.post("/servers/:guildId/scheduler", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const { guildId } = req.params;
    const {
        channelId,
        title,
        description,
        image,
        thumbnail,
        footer,
        embedColor,
        scheduledAt
    } = req.body;

    if (
        typeof channelId !== "string" ||
        typeof title !== "string" ||
        typeof description !== "string" ||
        !title.trim() ||
        !description.trim() ||
        title.trim().length > 256 ||
        description.trim().length > 4000 ||
        (footer !== undefined && typeof footer !== "string") ||
        (typeof footer === "string" && footer.length > 2048) ||
        title.trim().length + description.trim().length +
            (typeof footer === "string" ? footer.length : 0) > 6000 ||
        !isOptionalHttpUrl(image) ||
        !isOptionalHttpUrl(thumbnail) ||
        typeof embedColor !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(embedColor) ||
        !isFutureIsoDate(scheduledAt)
    ) {
        return res.status(400).send("Please check the announcement fields and schedule time.");
    }

    try {
        const guild = await getManageableGuild(
            req.session.discordAccessToken,
            guildId
        );

        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const allChannels = await botApi.getGuildChannels(guildId);
        if (!allChannels.some(item =>
            item.id === channelId &&
            (item.type === 0 || item.type === 5)
        )) {
            return res.status(400).send("Choose a text or announcement channel in this server.");
        }

        await botApi.scheduleAnnouncement({
            guildId,
            channelId,
            authorId: req.session.discordUser.id,
            title,
            description,
            image,
            thumbnail,
            footer,
            color: parseInt(embedColor.slice(1), 16),
            scheduledAt
        });

        return res.redirect(303, `/servers/${guildId}/scheduler?scheduled=1`);
    } catch (error) {
        console.error("Schedule announcement error:", error);
        const status = [400, 403, 404].includes(error.status)
            ? error.status
            : 502;
        return res.status(status).send("Could not schedule the announcement.");
    }
});

module.exports = router;
