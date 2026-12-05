const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds } = require("../lib/discordGuilds");

const router = express.Router();

router.get("/servers/:guildId/generator", async (req, res) => {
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

        return res.render("pages/generator", {
            title: "AI Image Generator | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            channels: channels.filter(channel =>
                channel.type === 0 || channel.type === 5
            ),
            botEnabled: botStatus.installed && botStatus.enabled,
            configured: Boolean(
                process.env.CLOUDFLARE_API_TOKEN &&
                process.env.CLOUDFLARE_ACCOUNT_ID
            ),
            generated: req.query.generated === "1",
            countSaved: req.query.countSaved !== "0"
        });
    } catch (error) {
        console.error("Image generator page error:", error);
        return res.status(503).send("Could not open the image generator.");
    }
});

router.post("/servers/:guildId/generator", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const { channelId, prompt } = req.body;
    if (
        typeof channelId !== "string" ||
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.trim().length > 1000
    ) {
        return res.status(400).send("Enter a prompt of up to 1,000 characters.");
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

        const result = await botApi.generateImage({
            guildId: guild.id,
            channelId,
            authorId: req.session.discordUser.id,
            prompt: prompt.trim()
        });

        return res.redirect(303,
            `/servers/${guild.id}/generator?generated=1&countSaved=${result.countSaved ? "1" : "0"}`
        );
    } catch (error) {
        console.error("Dashboard image generation error:", error);
        const status = [400, 403, 404, 429].includes(error.status)
            ? error.status
            : 502;
        const message = status === 429
            ? error.message
            : "Could not generate the image. Check bot and Cloudflare configuration.";
        return res.status(status).send(message);
    }
});

module.exports = router;
