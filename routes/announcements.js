const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds, getManageableGuild } = require("../lib/discordGuilds");

const router = express.Router();

async function getGuildChannels(guildId) {
    return botApi.getGuildChannels(guildId);
}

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

router.get("/servers/:guildId/announcements", async (req, res) => {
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

        const allChannels = await getGuildChannels(guildId);
        const channels = allChannels.filter(channel =>
            channel.type === 0 || channel.type === 5
        );

        return res.render("pages/announcements", {
            title: "Announcement Manager | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            channels,
            published: req.query.published === "1"
        });
    } catch (error) {
        console.error("Announcement page error:", error);
        return res.status(500).send("Could not open the announcement manager.");
    }
});

router.post("/servers/:guildId/announcements", async (req, res) => {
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
        mention
    } = req.body;

    if (
        typeof channelId !== "string" ||
        typeof title !== "string" ||
        typeof description !== "string" ||
        !title.trim() ||
        !description.trim() ||
        title.trim().length > 256 ||
        description.trim().length > 4096 ||
        (footer !== undefined && typeof footer !== "string") ||
        (typeof footer === "string" && footer.length > 2048) ||
        (embedColor !== undefined &&
            (typeof embedColor !== "string" || !/^#[0-9a-f]{6}$/i.test(embedColor))) ||
        title.trim().length + description.trim().length +
            (typeof footer === "string" ? footer.length : 0) > 6000 ||
        !isOptionalHttpUrl(image) ||
        !isOptionalHttpUrl(thumbnail) ||
        !["none", "everyone", "here"].includes(mention || "none")
    ) {
        return res.status(400).send("Please check the announcement fields and try again.");
    }

    try {
        const guild = await getManageableGuild(
            req.session.discordAccessToken,
            guildId
        );

        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const allChannels = await getGuildChannels(guildId);
        if (!allChannels.some(item =>
            item.id === channelId &&
            (item.type === 0 || item.type === 5)
        )) {
            return res.status(400).send("Choose a text or announcement channel in this server.");
        }

        await botApi.publishAnnouncement({
            guildId,
            channelId,
            authorId: req.session.discordUser.id,
            title,
            description,
            image,
            thumbnail,
            footer,
            color: embedColor ? parseInt(embedColor.slice(1), 16) : 0x9147ff,
            mention
        });

        return res.redirect(303, `/servers/${guildId}/announcements?published=1`);
    } catch (error) {
        console.error("Announcement publish error:", error);
        const status = [400, 403, 404, 500].includes(error.status)
            ? error.status
            : 502;
        const message = error.status && error.message
            ? error.message
            : "Could not publish the announcement. Check the bot API and channel permissions.";
        return res.status(status).send(message);
    }
});

module.exports = router;
