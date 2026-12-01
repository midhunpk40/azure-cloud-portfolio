
const { app } = require("@azure/functions");
const { authorizeAdmin } = require("../shared/auth");

const ALLOWED_ORIGIN = "http://localhost:8123";

app.http("adminMe", {
    methods: ["GET", "OPTIONS"],
    authLevel: "anonymous",
    route: "portfolio-admin/me",
    handler: async (request, context) => {
        const origin = request.headers.get("origin");

        if (origin !== ALLOWED_ORIGIN) {
            return {
                status: 403,
                jsonBody: { error: "Origin not allowed." }
            };
        }

        const corsHeaders = {
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Authorization, Content-Type",
            "Access-Control-Max-Age": "600",
            "Vary": "Origin"
        };

        if (request.method === "OPTIONS") {
            return {
                status: 204,
                headers: corsHeaders
            };
        }

        const result = await authorizeAdmin(request);

        if (!result.authorized) {
            return {
                status: result.status,
                headers: corsHeaders,
                jsonBody: {
                    authenticated: false,
                    error: result.error
                }
            };
        }

        context.log("Authorized admin identity verified.");

        return {
            status: 200,
            headers: corsHeaders,
            jsonBody: {
                authenticated: true,
                message: "Admin authorization successful."
            }
        };
    }
});
