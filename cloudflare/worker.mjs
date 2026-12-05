import { httpServerHandler } from "cloudflare:node";
import app from "../server.js";
import { renderView } from "./compiledViews.mjs";

app.render = function render(name, options, callback) {
    if (typeof options === "function") {
        callback = options;
        options = {};
    }

    const renderOptions = Object.assign(
        {},
        app.locals,
        options && options._locals,
        options
    );

    try {
        const html = renderView(name, renderOptions);
        if (callback) return callback(null, html);
        return html;
    } catch (error) {
        if (callback) return callback(error);
        throw error;
    }
};

app.listen(3000);

export default httpServerHandler({ port: 3000 });
