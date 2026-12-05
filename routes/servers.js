
const express = require("express");
const botApi = require("../lib/botApi");

const router = express.Router();

// Show Discord servers the user can manage
router.get("/servers", async (req, res) => {
    if (!req.session.discordUser || !req.session.discordAccessToken) {
        return res.redirect("/login");
    }

    try {
        const response = await fetch(
            "https://discord.com/api/v10/users/@me/guilds",
            {
                headers: {
                    Authorization: `Bearer ${req.session.discordAccessToken}`
                }
            }
        );

        if (!response.ok) {
            return res.status(401).send(
                "Discord session expired. Please log in again."
            );
        }

        const allGuilds = await response.json();

        // Administrator = 0x8, Manage Server = 0x20
        const guilds = allGuilds.filter(guild => {
            const permissions = BigInt(guild.permissions || "0");

            return guild.owner ||
                (permissions & 0x8n) !== 0n ||
                (permissions & 0x20n) !== 0n;
        });

        const { guilds: botGuilds, isBotOwner } =
            await botApi.getGuilds(req.session.discordUser.id);

        res.render("pages/servers", {
            title: "Select a Server | OFFICIAL ZEN",
            user: req.session.discordUser,
            guilds,
            botGuilds,
            isBotOwner
        });

    } catch (error) {
        console.error("Server selection error:", error);
        res.status(500).send("Could not load your Discord servers.");
    }
});

module.exports = router;
