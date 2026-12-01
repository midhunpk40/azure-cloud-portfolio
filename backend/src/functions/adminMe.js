"use strict";

const { app } = require("@azure/functions");

const {
    getCorsHeaders,
    corsError,
    handlePreflight,
    requireAdmin,
    jsonResponse
} = require("../shared/adminHttp");

app.http("adminMe", {
    methods: ["GET", "OPTIONS"],
    authLevel: "anonymous",
    route: "portfolio-admin/me",

    handler: async (request, context) => {
        const headers = getCorsHeaders(request);

        if (!headers) {
            return corsError();
        }

        if (request.method === "OPTIONS") {
            return handlePreflight(headers);
        }

        try {
            const result = await requireAdmin(request);

            if (!result.authorized) {
                return jsonResponse(result.status, headers, {
                    authenticated: false,
                    error: result.error
                });
            }

            context.log("Authorized admin identity verified.");

            return jsonResponse(200, headers, {
                authenticated: true,
                message: "Admin authorization successful."
            });
        } catch (error) {
            context.error("Admin identity verification failed:", error);

            return jsonResponse(500, headers, {
                authenticated: false,
                error: "Unable to verify administrator."
            });
        }
    }
});
