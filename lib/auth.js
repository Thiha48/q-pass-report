const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");

function getBearerToken(req) {
    const h = req.headers.authorization || req.headers.Authorization;
    if (!h || typeof h !== "string") return null;
    const m = /^Bearer\s+(.+)$/i.exec(h.trim());
    return m ? m[1] : null;
}

/**
 * Verifies JWT and returns MongoDB ObjectId for the authenticated user (JWT `sub`).
 */
function verifyUserObjectId(req) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return { ok: false, status: 500, error: "Server misconfiguration" };
    }
    const token = getBearerToken(req);
    if (!token) {
        return { ok: false, status: 401, error: "Authorization required" };
    }
    let payload;
    try {
        payload = jwt.verify(token, secret);
    } catch {
        return { ok: false, status: 401, error: "Invalid or expired token" };
    }
    const sub = payload && payload.sub;
    if (!sub || typeof sub !== "string") {
        return { ok: false, status: 401, error: "Invalid token" };
    }
    try {
        return { ok: true, userId: sub };
    } catch {
        return { ok: false, status: 401, error: "Invalid token" };
    }
}

module.exports = { getBearerToken, verifyUserObjectId };
