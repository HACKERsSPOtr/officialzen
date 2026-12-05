const crypto = require("crypto");

const COOKIE_NAME = "oz.sid";
const DEFAULT_MAX_AGE = 24 * 60 * 60 * 1000;

function createKey(secret) {
    return crypto.createHash("sha256").update(secret).digest();
}

function seal(data, expiresAt, key) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
        cipher.update(JSON.stringify({ data, expiresAt }), "utf8"),
        cipher.final()
    ]);

    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function unseal(value, key) {
    const sealed = Buffer.from(value, "base64url");
    if (sealed.length < 29) {
        throw new Error("Invalid session cookie.");
    }

    const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        key,
        sealed.subarray(0, 12)
    );
    decipher.setAuthTag(sealed.subarray(12, 28));
    const plaintext = Buffer.concat([
        decipher.update(sealed.subarray(28)),
        decipher.final()
    ]).toString("utf8");
    const payload = JSON.parse(plaintext);

    if (
        !payload ||
        typeof payload !== "object" ||
        !payload.data ||
        typeof payload.data !== "object" ||
        !Number.isFinite(payload.expiresAt) ||
        payload.expiresAt <= Date.now()
    ) {
        throw new Error("Expired or invalid session cookie.");
    }

    return payload;
}

function getCookieValue(header, name) {
    if (!header) return null;

    for (const part of header.split(";")) {
        const separator = part.indexOf("=");
        if (separator < 0 || part.slice(0, separator).trim() !== name) continue;

        try {
            return decodeURIComponent(part.slice(separator + 1).trim());
        } catch (error) {
            return null;
        }
    }

    return null;
}

function createCookie(value, options, maxAge) {
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(value)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax"
    ];

    if (options.secure) parts.push("Secure");
    if (maxAge <= 0) {
        parts.push("Max-Age=0", "Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    } else {
        parts.push(`Max-Age=${Math.floor(maxAge / 1000)}`);
    }

    return parts.join("; ");
}

function encryptedSession(options) {
    if (!options || typeof options.secret !== "string" || !options.secret) {
        throw new Error("A session secret is required.");
    }

    const key = createKey(options.secret);
    const maxAge = options.maxAge || DEFAULT_MAX_AGE;

    return (req, res, next) => {
        res.setHeader("Cache-Control", "no-store");

        const encoded = getCookieValue(req.headers.cookie, COOKIE_NAME);
        const hadCookie = Boolean(encoded);
        let sessionData = Object.create(null);
        let expiresAt = Date.now() + maxAge;
        let cookieWritten = false;
        let destroyed = false;

        if (encoded) {
            try {
                const payload = unseal(encoded, key);
                sessionData = Object.assign(Object.create(null), payload.data);
                expiresAt = payload.expiresAt;
            } catch (error) {
                res.setHeader("Set-Cookie", createCookie("", options, 0));
                cookieWritten = true;
            }
        }

        const writeCookie = () => {
            if (cookieWritten) return;

            if (destroyed || Object.keys(sessionData).length === 0) {
                if (!hadCookie && !destroyed) {
                    cookieWritten = true;
                    return;
                }
                res.setHeader("Set-Cookie", createCookie("", options, 0));
            } else {
                const remaining = expiresAt - Date.now();
                if (remaining <= 0) {
                    res.setHeader("Set-Cookie", createCookie("", options, 0));
                } else {
                    const value = seal(sessionData, expiresAt, key);
                    res.setHeader(
                        "Set-Cookie",
                        createCookie(value, options, remaining)
                    );
                }
            }

            cookieWritten = true;
        };

        Object.defineProperties(sessionData, {
            regenerate: {
                enumerable: false,
                value(callback) {
                    Object.keys(sessionData).forEach(key => delete sessionData[key]);
                    expiresAt = Date.now() + maxAge;
                    destroyed = false;
                    cookieWritten = false;
                    if (callback) callback(null);
                }
            },
            save: {
                enumerable: false,
                value(callback) {
                    try {
                        writeCookie();
                        if (callback) callback(null);
                    } catch (error) {
                        if (callback) callback(error);
                        else throw error;
                    }
                }
            },
            destroy: {
                enumerable: false,
                value(callback) {
                    Object.keys(sessionData).forEach(key => delete sessionData[key]);
                    destroyed = true;
                    res.setHeader("Set-Cookie", createCookie("", options, 0));
                    cookieWritten = true;
                    if (callback) callback(null);
                }
            }
        });

        req.session = sessionData;

        const originalEnd = res.end;
        res.end = function (...args) {
            writeCookie();
            return originalEnd.apply(this, args);
        };

        next();
    };
}

module.exports = encryptedSession;
