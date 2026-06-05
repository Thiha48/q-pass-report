const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getDb } = require("../lib/mongodb");

const USERS = "users";

function readJsonBody(req) {
    const b = req.body;
    if (b != null) {
        if (typeof b === "string") {
            try {
                return Promise.resolve(b ? JSON.parse(b) : {});
            } catch {
                return Promise.reject(new Error("invalid json"));
            }
        }
        if (Buffer.isBuffer(b)) {
            try {
                const s = b.toString("utf8");
                return Promise.resolve(s ? JSON.parse(s) : {});
            } catch {
                return Promise.resolve({});
            }
        }
        if (typeof b === "object") {
            return Promise.resolve(b);
        }
    }
    return new Promise((resolve, reject) => {
        let raw = "";
        req.on("data", (c) => {
            raw += c;
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch (e) {
                reject(e);
            }
        });
        req.on("error", reject);
    });
}

function json(res, status, body) {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
    if (req.method === "OPTIONS") {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        res.statusCode = 204;
        return res.end();
    }

    if (req.method !== "POST") {
        return json(res, 405, { ok: false, error: "Method not allowed" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return json(res, 500, { ok: false, error: "Server misconfiguration" });
    }

    let body;
    try {
        body = await readJsonBody(req);
    } catch {
        return json(res, 400, { ok: false, error: "Invalid JSON" });
    }

    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!username || !password) {
        return json(res, 400, { ok: false, error: "Username and password are required" });
    }

    try {
        const db = await getDb();
        const user = await db.collection(USERS).findOne({ username });
        if (!user || !user.passwordHash) {
            return json(res, 401, { ok: false, error: "Invalid username or password" });
        }

        const match = await bcrypt.compare(password, user.passwordHash);
        if (!match) {
            return json(res, 401, { ok: false, error: "Invalid username or password" });
        }

        const token = jwt.sign(
            {
                sub: String(user._id),
                username: user.username,
            },
            secret,
            { expiresIn: process.env.JWT_EXPIRES_IN || "2h" },
        );

        return json(res, 200, {
            ok: true,
            token,
            userId: String(user.id),
            username: user.username,
        });
    } catch (err) {
        return json(res, 500, { ok: false, error: "Server error" });
    }
};
