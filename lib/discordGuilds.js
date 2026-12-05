async function getManageableGuilds(accessToken) {
    const response = await fetch(
        "https://discord.com/api/v10/users/@me/guilds",
        {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(`Could not load Discord servers (${response.status}).`);
    }

    const guilds = await response.json();

    return guilds.filter(guild => {
        const permissions = BigInt(guild.permissions || "0");

        return guild.owner ||
            (permissions & 0x8n) !== 0n ||
            (permissions & 0x20n) !== 0n;
    });
}

async function getManageableGuild(accessToken, guildId) {
    const guilds = await getManageableGuilds(accessToken);
    return guilds.find(guild => guild.id === guildId) || null;
}

module.exports = { getManageableGuilds, getManageableGuild };
