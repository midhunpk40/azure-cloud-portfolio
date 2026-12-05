"use strict";

const { authorizeAdmin } = require("./auth");

const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const ALLOWED_ORIGINS = new Set([
    "http://localhost:8123",
    "https://agreeable-forest-0bbc72100-1.eastasia.5.azurestaticapps.net",
    "https://agreeable-forest-0bbc72100.5.azurestaticapps.net",
    "https://portfolio.midhunpk.site",
    ...extraOrigins
]);

function getCorsHeaders(request) {
    const origin = request.headers.get("origin");

    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
        return null;
    }

    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Max-Age": "600",
        "Vary": "Origin"
    };
}

function corsError() {
    return {
        status: 403,
        jsonBody: { error: "Origin not allowed." }
    };
}

function handlePreflight(headers) {
    return { status: 204, headers };
}

async function requireAdmin(request) {
    return authorizeAdmin(request);
}

function jsonResponse(status, headers, body) {
    return { status, headers, jsonBody: body };
}

module.exports = {
    getCorsHeaders,
    corsError,
    handlePreflight,
    requireAdmin,
    jsonResponse
};
