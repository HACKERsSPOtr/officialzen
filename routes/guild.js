const express = require("express");
const botApi = require("../lib/botApi");
const router = express.Router();

router.get("/servers/:guildId", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    const { guildId } = req.params;

    try {
        // Verify that this Discord user can manage the selected server
        const userResponse = await fetch(
            "https://discord.com/api/v10/users/@me/guilds",
            {
                headers: {
                    Authorization: `Bearer ${req.session.discordAccessToken}`
                }
            }
        );

        if (!userResponse.ok) {
            return res.status(401).send("Discord session expired. Please log in again.");
        }

        const guilds = await userResponse.json();

        const manageableGuilds = guilds.filter(g => {
            const permissions = BigInt(g.permissions || "0");

            return g.owner ||
                (permissions & 0x8n) !== 0n ||
                (permissions & 0x20n) !== 0n;
        });
        const guild = manageableGuilds.find(g => g.id === guildId);

        if (!guild) {
            return res.status(403).send("You don't have permission to manage this server.");
        }

        // Check whether OFFICIAL ZEN is installed
        const { installed: botInstalled } = await botApi.getGuild(guildId);

        req.session.selectedGuildId = guildId;

        res.render("pages/guild", {
            title: `${guild.name} | OFFICIAL ZEN`,
            user: req.session.discordUser,
            guild,
            guilds: manageableGuilds,
            botInstalled
        });

    } catch (error) {
        console.error("Guild dashboard error:", error);
        res.status(500).send("Could not load the server dashboard.");
    }
});

module.exports = router;
