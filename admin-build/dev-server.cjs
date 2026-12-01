
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "staticwebapp.config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

const headers = { ...(config.globalHeaders || {}) };

// Local development only: permit the isolated Admin API.
const csp = headers["Content-Security-Policy"] || "";

headers["Content-Security-Policy"] = csp.replace(
    /connect-src ([^;]+)/,
    "connect-src $1 http://localhost:7071"
);

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml"
};

const server = http.createServer((req, res) => {
    for (const [name, value] of Object.entries(headers)) {
        res.setHeader(name, value);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405);
        return res.end("Method Not Allowed");
    }

    let pathname;

    try {
        pathname = decodeURIComponent(
            new URL(req.url, "http://localhost").pathname
        );
    } catch {
        res.writeHead(400);
        return res.end("Bad Request");
    }

    if (pathname === "/") pathname = "/index.html";

    const filePath = path.resolve(root, "." + pathname);

    if (!filePath.startsWith(root + path.sep)) {
        res.writeHead(403);
        return res.end("Forbidden");
    }

    fs.stat(filePath, (error, stats) => {
        if (error || !stats.isFile()) {
            res.writeHead(404);
            return res.end("Not Found");
        }

        res.setHeader(
            "Content-Type",
            mimeTypes[path.extname(filePath).toLowerCase()] ||
                "application/octet-stream"
        );

        res.writeHead(200);

        if (req.method === "HEAD") return res.end();

        fs.createReadStream(filePath).pipe(res);
    });
});

server.listen(8123, "127.0.0.1", () => {
    console.log("Local portfolio server running at http://localhost:8123");
    console.log("Admin sign-in: http://localhost:8123/admin.html");
    console.log("Local Admin API permitted by development CSP.");
});
