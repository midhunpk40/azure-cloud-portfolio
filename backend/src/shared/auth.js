"use strict";

const path = require("node:path");
require("dotenv").config({
    path: path.resolve(__dirname, "../../.env")
});

const CONSUMER_TENANT_ID =
    "9188040d-6c67-4c5b-b112-36a304b66dad";

const JWKS_URL =
    "https://login.microsoftonline.com/consumers/discovery/v2.0/keys";

let verificationKeySet;

async function authorizeAdmin(request) {
    const apiClientId = process.env.ADMIN_API_CLIENT_ID;
    const spaClientId = process.env.ADMIN_SPA_CLIENT_ID;
    const allowedOid = process.env.ADMIN_ALLOWED_OID;
    const allowedTid = process.env.ADMIN_ALLOWED_TID;

    if (!apiClientId || !spaClientId || !allowedOid || !allowedTid) {
        return {
            authorized: false,
            status: 500,
            error: "Admin authorization configuration is incomplete."
        };
    }

    if (allowedTid !== CONSUMER_TENANT_ID) {
        return {
            authorized: false,
            status: 500,
            error: "Invalid admin tenant configuration."
        };
    }

    const authorization = request.headers.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
        return {
            authorized: false,
            status: 401,
            error: "Authentication required."
        };
    }

    try {
        const { jwtVerify, createRemoteJWKSet } =
            await import("jose");

        if (!verificationKeySet) {
            verificationKeySet = createRemoteJWKSet(
                new URL(JWKS_URL)
            );
        }

        const expectedIssuer =
            `https://login.microsoftonline.com/${allowedTid}/v2.0`;

        const { payload } = await jwtVerify(
            match[1],
            verificationKeySet,
            {
                algorithms: ["RS256"],
                issuer: expectedIssuer,
                audience: apiClientId,
                clockTolerance: 5
            }
        );

        const scopes = (payload.scp || "").split(" ");

        if (
            payload.ver !== "2.0" ||
            payload.tid !== allowedTid ||
            payload.oid !== allowedOid ||
            payload.azp !== spaClientId ||
            !scopes.includes("access_as_user")
        ) {
            return {
                authorized: false,
                status: 403,
                error: "This account is not authorized."
            };
        }

        return {
            authorized: true,
            claims: {
                oid: payload.oid,
                tid: payload.tid
            }
        };

    } catch (error) {
        // Never log or return the supplied bearer token.
        return {
            authorized: false,
            status: 401,
            error: "Invalid or expired access token."
        };
    }
}

module.exports = { authorizeAdmin };
