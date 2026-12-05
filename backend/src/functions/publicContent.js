"use strict";

const { app } = require("@azure/functions");
const contentStore = require("../services/contentStore");

const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const ALLOWED_ORIGINS = new Set([
    "http://localhost:8123",
    "https://agreeable-forest-0bbc72100.5.azurestaticapps.net",
    "https://agreeable-forest-0bbc72100-1.eastasia.5.azurestaticapps.net",
    "https://portfolio.midhunpk.site",
    ...extraOrigins
]);

function getHeaders(request) {
    const origin = request.headers.get("origin");
    const headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "Vary": "Origin"
    };

    if (origin && ALLOWED_ORIGINS.has(origin)) {
        headers["Access-Control-Allow-Origin"] = origin;
    }

    return headers;
}

function jsonResponse(request, status, data) {
    return {
        status,
        headers: getHeaders(request),
        body: JSON.stringify(data)
    };
}

app.http("publicContent", {
    methods: ["GET", "OPTIONS"],
    authLevel: "anonymous",
    route: "portfolio-content/{collection}",

    handler: async (request, context) => {
        if (request.method === "OPTIONS") {
            return {
                status: 204,
                headers: {
                    ...getHeaders(request),
                    "Access-Control-Allow-Methods": "GET, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type",
                    "Access-Control-Max-Age": "86400"
                }
            };
        }

        try {
            const collection = request.params.collection;

            if (!["projects", "blogs"].includes(collection)) {
                return jsonResponse(request, 404, {
                    error: "Content collection not found."
                });
            }

            const items = await contentStore.listContent(collection, {
                status: "published"
            });

            const publishedItems = items.filter(
                item => item && item.status === "published"
            );

            return jsonResponse(request, 200, {
                items: publishedItems,
                count: publishedItems.length
            });

        } catch (error) {
            context.error("Public content API failed:", error);

            return jsonResponse(request, 500, {
                error: "Unable to load published content."
            });
        }
    }
});
