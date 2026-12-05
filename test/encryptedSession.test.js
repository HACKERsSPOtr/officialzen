const assert = require("node:assert/strict");
const test = require("node:test");
const encryptedSession = require("../lib/encryptedSession");

const secret = "local-test-secret-that-is-long-enough";

function runMiddleware(middleware, cookie) {
    const headers = {};
    const req = { headers: { cookie } };
    const res = {
        setHeader(name, value) {
            headers[name] = value;
        },
        end() {
            return this;
        }
    };

    middleware(req, res, error => {
        if (error) throw error;
    });

    return { req, res, headers };
}

test("encrypted session survives a request and keeps the cookie secure", () => {
    const middleware = encryptedSession({ secret, secure: true });
    const first = runMiddleware(middleware);
    first.req.session.discordUser = { id: "123", username: "zen" };
    first.req.session.discordAccessToken = "oauth-token";
    first.res.end();

    const setCookie = first.headers["Set-Cookie"];
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(first.headers["Cache-Control"], /no-store/);

    const cookie = setCookie.split(";")[0];
    const second = runMiddleware(middleware, cookie);
    assert.deepEqual(
        JSON.parse(JSON.stringify(second.req.session.discordUser)),
        { id: "123", username: "zen" }
    );
    assert.equal(second.req.session.discordAccessToken, "oauth-token");
});

test("tampered session cookies are discarded", () => {
    const middleware = encryptedSession({ secret });
    const first = runMiddleware(middleware);
    first.req.session.discordUser = { id: "123" };
    first.res.end();

    const [name, value] = first.headers["Set-Cookie"].split(";")[0].split("=");
    const firstCharacter = value[0] === "a" ? "b" : "a";
    const tampered = `${name}=${firstCharacter}${value.slice(1)}`;
    const next = runMiddleware(middleware, tampered);

    assert.equal(next.req.session.discordUser, undefined);
    assert.match(next.headers["Set-Cookie"], /Max-Age=0/);
});

test("empty sessions do not create cookies and destroy clears existing ones", () => {
    const middleware = encryptedSession({ secret });
    const empty = runMiddleware(middleware);
    empty.res.end();
    assert.equal(empty.headers["Set-Cookie"], undefined);

    const authenticated = runMiddleware(middleware);
    authenticated.req.session.discordUser = { id: "123" };
    authenticated.res.end();

    const session = runMiddleware(
        middleware,
        authenticated.headers["Set-Cookie"].split(";")[0]
    );
    session.req.session.destroy();
    session.res.end();
    assert.match(session.headers["Set-Cookie"], /Max-Age=0/);
});
