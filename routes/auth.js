
const express = require("express");
const crypto = require("crypto");

const router = express.Router();

const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const REDIRECT_URI = `${process.env.DASHBOARD_URL}/auth/callback`;

// Login with Discord
router.get("/login", (req, res) => {
    if (!CLIENT_ID || !CLIENT_SECRET) {
        return res.status(500).send("Discord OAuth configuration is missing.");
    }

    const state = crypto.randomBytes(24).toString("hex");

    req.session.oauthState = state;

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: "code",
        scope: "identify guilds",
        state
    });

    res.redirect(
        `https://discord.com/oauth2/authorize?${params.toString()}`
    );
});

// Discord OAuth callback
router.get("/auth/callback", async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
        return res.status(400).send("Discord login was cancelled.");
    }

    if (
        !code ||
        !state ||
        !req.session.oauthState ||
        state !== req.session.oauthState
    ) {
        return res.status(400).send("Invalid login request. Please try again.");
    }

    delete req.session.oauthState;

    try {
        const tokenResponse = await fetch(
            "https://discord.com/api/v10/oauth2/token",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams({
                    client_id: CLIENT_ID,
                    client_secret: CLIENT_SECRET,
                    grant_type: "authorization_code",
                    code,
                    redirect_uri: REDIRECT_URI
                })
            }
        );

        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok) {
            console.error("Discord token exchange failed:", tokenData);
            return res.status(400).send("Discord authentication failed.");
        }

        const userResponse = await fetch(
            "https://discord.com/api/v10/users/@me",
            {
                headers: {
                    Authorization: `Bearer ${tokenData.access_token}`
                }
            }
        );

        if (!userResponse.ok) {
            return res.status(400).send("Could not retrieve your Discord account.");
        }

        const user = await userResponse.json();

        // Regenerate session after successful authentication
        req.session.regenerate(sessionError => {
            if (sessionError) {
                console.error(sessionError);
                return res.status(500).send("Could not create login session.");
            }

            req.session.discordUser = {
                id: user.id,
                username: user.username,
                global_name: user.global_name,
                avatar: user.avatar
            };

            req.session.discordAccessToken = tokenData.access_token;

            req.session.save(saveError => {
                if (saveError) {
                    console.error(saveError);
                    return res.status(500).send("Could not save login session.");
                }

                res.redirect("/");
            });
        });

    } catch (err) {
        console.error("Discord OAuth error:", err);
        res.status(500).send("Something went wrong during Discord login.");
    }
});

// Logout
router.get("/logout", (req, res) => {
    req.session.destroy(() => {
        res.redirect("/");
    });
});

module.exports = router;
