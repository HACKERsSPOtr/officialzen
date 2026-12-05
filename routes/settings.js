const express = require("express");
const botApi = require("../lib/botApi");
const { getManageableGuilds } = require("../lib/discordGuilds");

const router = express.Router();

router.get("/servers/:guildId/settings", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    try {
        const guilds = await getManageableGuilds(req.session.discordAccessToken);
        const guild = guilds.find(item => item.id === req.params.guildId);
        if (!guild) {
            return res.status(403).send("You cannot manage this server.");
        }

        const [botStatus, overview] = await Promise.all([
            botApi.getGuild(guild.id),
            botApi.getOverview()
        ]);

        return res.render("pages/settings", {
            title: "Server Settings | OFFICIAL ZEN",
            user: req.session.discordUser,
            guild,
            guilds,
            botInstalled: botStatus.installed,
            botEnabled: botStatus.enabled,
            botOnline: overview.botOnline,
            imageGeneratorConfigured: Boolean(
                process.env.CLOUDFLARE_API_TOKEN &&
                process.env.CLOUDFLARE_ACCOUNT_ID
            )
        });
    } catch (error) {
        console.error("Server settings page error:", error);
        return res.status(503).send("Could not load server settings.");
    }
});

module.exports = router;
