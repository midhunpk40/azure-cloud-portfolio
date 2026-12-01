
"use strict";

const { app } = require("@azure/functions");

const {
    listContent,
    getContent,
    createContent,
    updateContent,
    deleteContent
} = require("../services/contentStore");

const {
    getCorsHeaders,
    corsError,
    handlePreflight,
    requireAdmin,
    jsonResponse
} = require("../shared/adminHttp");

const VALID_COLLECTIONS = ["projects", "blogs"];

app.http("adminContent", {
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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
            const authorization = await requireAdmin(request);

            if (!authorization.authorized) {
                return jsonResponse(
                    authorization.status,
                    headers,
                    {
                        authenticated: false,
                        error: authorization.error
                    }
                );
            }

            const collection = request.params.collection;
            const id = request.params.id;

            if (!VALID_COLLECTIONS.includes(collection)) {
                return jsonResponse(400, headers, {
                    error: "Collection must be projects or blogs."
                });
            }

            if (request.method === "GET") {
                if (id) {
                    const item = await getContent(collection, id);

                    if (!item) {
                        return jsonResponse(404, headers, {
                            error: "Content not found."
                        });
                    }

                    return jsonResponse(200, headers, { item });
                }

                const status = request.query.get("status");

                if (
                    status &&
                    !["draft", "published"].includes(status)
                ) {
                    return jsonResponse(400, headers, {
                        error: "Invalid status filter."
                    });
                }

                const items = await listContent(
                    collection,
                    status ? { status } : {}
                );

                return jsonResponse(200, headers, {
                    items,
                    count: items.length
                });
            }

            if (request.method === "POST") {
                if (id) {
                    return jsonResponse(400, headers, {
                        error: "Do not provide an ID in the URL when creating content."
                    });
                }

                const body = await request.json();
                const item = await createContent(collection, body);

                return jsonResponse(201, headers, {
                    message: "Content created successfully.",
                    item
                });
            }

            if (request.method === "PUT") {
                if (!id) {
                    return jsonResponse(400, headers, {
                        error: "An item ID is required for updates."
                    });
                }

                const body = await request.json();
                const item = await updateContent(collection, id, body);

                if (!item) {
                    return jsonResponse(404, headers, {
                        error: "Content not found."
                    });
                }

                return jsonResponse(200, headers, {
                    message: "Content updated successfully.",
                    item
                });
            }

            if (request.method === "DELETE") {
                if (!id) {
                    return jsonResponse(400, headers, {
                        error: "An item ID is required for deletion."
                    });
                }

                const deleted = await deleteContent(collection, id);

                if (!deleted) {
                    return jsonResponse(404, headers, {
                        error: "Content not found."
                    });
                }

                return jsonResponse(200, headers, {
                    message: "Content deleted successfully."
                });
            }

            return jsonResponse(405, headers, {
                error: "Method not allowed."
            });

        } catch (error) {
            context.error(
                "Admin content operation failed:",
                error.message
            );

            const status =
                error instanceof SyntaxError
                    ? 400
                    : error.statusCode || 500;

            const message =
                status === 400 || status === 409
                    ? error.message
                    : status === 500
                        ? "An unexpected server error occurred."
                        : "The storage operation could not be completed.";

            return jsonResponse(status, headers, {
                error: message
            });
        }
    }
});
