const DEFAULT_WELCOME_SETTINGS = Object.freeze({
    contentTemplate: "👋 Welcome {user}!",
    titleTemplate: "Welcome to {server}!",
    descriptionTemplate: [
        "Hey {username}, we're glad you're here! 🎉",
        "",
        "• Check out the server rules.",
        "• Choose your roles.",
        "• Say hello to the community.",
        "",
        "You're member #{memberCount}.",
        "Joined: {joinedAt}",
        "",
        "Enjoy your stay!"
    ].join("\n"),
    backgroundUrl: "",
    color: 0x8054f6
});

module.exports = { DEFAULT_WELCOME_SETTINGS };
