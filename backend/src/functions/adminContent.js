
"use strict";

const { app } = require("@azure/functions");

const contentStore = require("../services/contentStore");

const {
    getCorsHeaders,
    corsError,
    handlePreflight,
    requireAdmin,
    jsonResponse
} = require("../shared/adminHttp");

app.http("adminContent", {
    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    authLevel: "anonymous",

    route: "portfolio-admin/content/{collection}/{id?}",

    handler: async (request, context) => {
        const headers = getCorsHeaders(request);

        if (!headers) {
            return corsError();
        }

        if (request.method === "OPTIONS") {
            return handlePreflight(headers);
        }

        try {
            // Verify the authorized Microsoft administrator.
            const authorization = await requireAdmin(request);

            if (!authorization.authorized) {
                return jsonResponse(
                    authorization.status || 403,
                    headers,
                    {
                        error: authorization.error ||
                            "Administrator authorization failed."
                    }
                );
            }

            const collection = request.params.collection;
            const id = request.params.id || null;

            if (!["projects", "blogs"].includes(collection)) {
                return jsonResponse(400, headers, {
                    error: "Invalid content collection."
                });
            }

            // LIST CONTENT
            if (request.method === "GET" && !id) {
                const status = request.query.get("status");

                if (
                    status &&
                    !["draft", "published"].includes(status)
                ) {
                    return jsonResponse(400, headers, {
                        error: "Invalid content status filter."
                    });
                }

                const items = await contentStore.listContent(
                    collection,
                    status ? { status } : {}
                );

                return jsonResponse(200, headers, {
                    success: true,
                    items,
                    count: items.length
                });
            }

            // READ ONE ITEM
            if (request.method === "GET" && id) {
                const item = await contentStore.getContent(
                    collection,
                    id
                );

                if (!item) {
                    return jsonResponse(404, headers, {
                        error: "Content not found."
                    });
                }

                return jsonResponse(200, headers, {
                    success: true,
                    item
                });
            }

            // CREATE CONTENT
            if (request.method === "POST") {
                if (id) {
                    return jsonResponse(400, headers, {
                        error: "An ID must not be included in the create URL."
                    });
                }

                const body = await request.json();

                const item = await contentStore.createContent(
                    collection,
                    body
                );

                return jsonResponse(201, headers, {
                    success: true,
                    message: "Content created successfully.",
                    item
                });
            }

            // UPDATE CONTENT
            if (
                ["PUT", "PATCH"].includes(request.method)
            ) {
                if (!id) {
                    return jsonResponse(400, headers, {
                        error: "Content ID is required for updates."
                    });
                }

                const body = await request.json();

                const item = await contentStore.updateContent(
                    collection,
                    id,
                    body
                );

                if (!item) {
                    return jsonResponse(404, headers, {
                        error: "Content not found."
                    });
                }

                return jsonResponse(200, headers, {
                    success: true,
                    message: "Content updated successfully.",
                    item
                });
            }

            // DELETE CONTENT
            if (request.method === "DELETE") {
                if (!id) {
                    return jsonResponse(400, headers, {
                        error: "Content ID is required for deletion."
                    });
                }

                const deleted = await contentStore.deleteContent(
                    collection,
                    id
                );

                if (!deleted) {
                    return jsonResponse(404, headers, {
                        error: "Content not found."
                    });
                }

                return jsonResponse(200, headers, {
                    success: true,
                    message: "Content deleted successfully."
                });
            }

            return jsonResponse(405, headers, {
                error: "Method not allowed."
            });

        } catch (error) {
            context.error("Admin content operation failed:", {
                message: error.message,
                code: error.code,
                statusCode: error.statusCode
            });

            return jsonResponse(
                error.statusCode || 500,
                headers,
                {
                    error: error.statusCode
                        ? error.message
                        : "An internal CMS operation failed."
                }
            );
        }
    }
});
