const fs = require("fs");
const path = require("path");
const ejs = require("ejs");

const viewsRoot = path.resolve(__dirname, "..", "views");
const outputPath = path.resolve(__dirname, "..", "cloudflare", "compiledViews.mjs");
const reservedWords = new Set(
    [
        "await", "break", "case", "catch", "class", "const", "continue",
        "debugger", "default", "delete", "do", "else", "enum", "export",
        "extends", "false", "finally", "for", "function", "if", "implements",
        "import", "in", "instanceof", "interface", "let", "new", "null",
        "package", "private", "protected", "public", "return", "static",
        "super", "switch", "this", "throw", "true", "try", "typeof", "var",
        "void", "while", "with", "yield"
    ]
);
const runtimeNames = new Set([
    "process",
    "Number",
    "Math",
    "encodeURIComponent",
    "decodeURIComponent",
    "parseInt",
    "parseFloat",
    "include",
    "locals",
    "escapeFn"
]);

function findTemplates(directory, result = []) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const filePath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            findTemplates(filePath, result);
        } else if (filePath.endsWith(".ejs")) {
            result.push(filePath);
        }
    }

    return result;
}

function getLocalNames(templateText) {
    const names = new Set();
    const tags = templateText.matchAll(/<%[=-]?([\s\S]*?)%>/g);

    for (const [, code] of tags) {
        for (const name of code.match(/[A-Za-z_$][\w$]*/g) || []) {
            if (!reservedWords.has(name) && !runtimeNames.has(name)) {
                names.add(name);
            }
        }
    }

    return [...names];
}

function compileTemplate(filePath) {
    const templateText = fs.readFileSync(filePath, "utf8");
    const template = new ejs.Template(templateText, {
        compileDebug: false,
        _with: false,
        localsName: "locals",
        destructuredLocals: getLocalNames(templateText)
    });

    template.compile();

    const templateName = path.relative(viewsRoot, filePath).split(path.sep).join("/");
    return `${JSON.stringify(templateName)}: (locals, include, escapeFn) => {\n${template.source}\n}`;
}

const renderers = findTemplates(viewsRoot)
    .map(compileTemplate)
    .join(",\n");

const generatedSource = `const renderers = {
${renderers}
};

function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&#34;",
        "'": "&#39;"
    })[character]);
}

function normalizeTemplateName(name) {
    const normalized = String(name).replace(/\\\\/g, "/");
    const marker = "/views/";
    const markerIndex = normalized.lastIndexOf(marker);
    let templateName = markerIndex === -1
        ? normalized.replace(/^\\/+/, "")
        : normalized.slice(markerIndex + marker.length);

    if (!templateName.endsWith(".ejs")) templateName += ".ejs";
    return templateName;
}

function resolveInclude(parentName, includeName) {
    const parts = parentName.split("/");
    parts.pop();

    for (const part of String(includeName).replace(/\\\\/g, "/").split("/")) {
        if (!part || part === ".") continue;
        if (part === "..") parts.pop();
        else parts.push(part);
    }

    const name = parts.join("/");
    return name.endsWith(".ejs") ? name : name + ".ejs";
}

export function renderView(name, locals = {}) {
    const templateName = normalizeTemplateName(name);
    const renderer = renderers[templateName];
    if (!renderer) throw new Error("Unknown view: " + templateName);

    const include = (includeName, includeLocals) =>
        renderView(
            resolveInclude(templateName, includeName),
            Object.assign({}, locals, includeLocals)
        );

    return renderer(locals, include, escapeHtml);
}
`;

fs.writeFileSync(outputPath, generatedSource);
