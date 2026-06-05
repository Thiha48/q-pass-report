const { getDb } = require("../lib/mongodb");
const { verifyUserObjectId } = require("../lib/auth");

const COLLECTION = "daily_reports";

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

function cors(res, methods) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", methods);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function normalizeActuals(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map((a) => ({
        title: typeof a?.title === "string" ? a.title : "",
        branch: typeof a?.branch === "string" ? a.branch : "",
        deadline: typeof a?.deadline === "string" ? a.deadline : "",
        status:
            a?.status === "complete" || a?.status === "in-progress" ?
                a.status :
                "in-progress",
        progress: typeof a?.progress === "string" ? a.progress : "",
    }));
}

module.exports = async function handler(req, res) {
    cors(res, "GET, POST, OPTIONS");

    if (req.method === "OPTIONS") {
        res.statusCode = 204;
        return res.end();
    }

    const auth = verifyUserObjectId(req);
    if (!auth.ok) {
        return json(res, auth.status, { ok: false, error: auth.error });
    }
    const { userId } = auth;

    try {
        const db = await getDb();
        const coll = db.collection(COLLECTION);

        if (req.method === "GET") {
            const doc = await coll.find({ userId }).sort({ createdAt: -1 }).limit(1).next();
            
            if (!doc) {
                return json(res, 404, { ok: false, error: "No saved daily report" });
            }
            return json(res, 200, {
                ok: true,
                data: {
                    v: doc.v,
                    name: doc.name,
                    location: doc.location || "",
                    plans: doc.plans,
                    actuals: doc.actuals,
                    next: doc.next,
                    problems: doc.problems,
                    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
                },
            });
        }

        if (req.method === "POST") {
            let body;
            try {
                body = await readJsonBody(req);
            } catch {
                return json(res, 400, { ok: false, error: "Invalid JSON" });
            }

            const name = typeof body.name === "string" ? body.name.trim() : "";
            const location = body.location;
            const plans = Array.isArray(body.plans) ?
                body.plans.map((p) => String(p ?? "")) :
                [];
            const actuals = normalizeActuals(body.actuals);
            const next = Array.isArray(body.next) ?
                body.next.map((p) => String(p ?? "")) :
                [];
            const problems = Array.isArray(body.problems) ?
                body.problems.map((p) => String(p ?? "")) :
                [];
            const v = typeof body.v === "number" ? body.v : 1;

            if (!name) {
                return json(res, 400, { ok: false, error: "Reporter name is required" });
            }
            if (!plans.some((p) => String(p).trim())) {
                return json(res, 400, { ok: false, error: "At least one plan item is required" });
            }
            if (!actuals.length || !actuals.every((a) => String(a.title || "").trim())) {
                return json(res, 400, {
                    ok: false,
                    error: "Each actual task needs a title",
                });
            }
            if (!next.some((p) => String(p).trim())) {
                return json(res, 400, { ok: false, error: "At least one next step is required" });
            }

            const now = new Date();
            await coll.insertOne({
                userId,
                v,
                name,
                location,
                plans,
                actuals,
                next,
                problems,
                createdAt: now,
            });

            return json(res, 200, { ok: true, createdAt: now.toISOString() });
        }

        return json(res, 405, { ok: false, error: "Method not allowed" });
    } catch (err) {
        return json(res, 500, { ok: false, error: "Server error" });
    }
};
