const path = require("path");

const botRoot = process.env.BOT_ROOT ||
    path.resolve(__dirname, "..", "OFFICIAL ZEN");

require("dotenv").config({
    path: path.join(botRoot, ".env")
});

const app = require("./server");
const PORT = process.env.PORT || 3000;

app.listen(PORT, "127.0.0.1", () => {
    console.log("================================");
    console.log("      OFFICIAL ZEN DASHBOARD");
    console.log("================================");
    console.log(`💜 Dashboard running on port ${PORT}`);
});
