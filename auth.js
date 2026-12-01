
import {
    PublicClientApplication,
    InteractionRequiredAuthError
} from "@azure/msal-browser";

// Microsoft Entra SPA registration
const CLIENT_ID = "151ddccf-d226-4f3b-8684-00420729eee3";

// Admin API delegated permission
const API_SCOPE =
    "api://29de6819-f290-42da-947c-feeb09ae3897/access_as_user";

// Local isolated Admin API
const ADMIN_API_URL =
    "http://localhost:7071/api/portfolio-admin/me";

const ADMIN_CONTENT_API =
    "http://localhost:7071/api/portfolio-admin/content";

const REDIRECT_URI = `${window.location.origin}/admin.html`;

const msalConfig = {
    auth: {
        clientId: CLIENT_ID,
        authority: "https://login.microsoftonline.com/consumers",
        redirectUri: REDIRECT_URI,
        postLogoutRedirectUri: REDIRECT_URI,
        navigateToLoginRequestUrl: false
    },
    cache: {
        cacheLocation: "sessionStorage",
        storeAuthStateInCookie: false
    },
    system: {
        loggerOptions: {
            piiLoggingEnabled: false,
            logLevel: 3
        }
    }
};

const loginRequest = {
    scopes: [API_SCOPE]
};

const msalInstance = new PublicClientApplication(msalConfig);

const elements = {
    status: document.getElementById("auth-status"),
    loginButton: document.getElementById("login-button"),
    logoutButton: document.getElementById("logout-button"),
    tokenButton: document.getElementById("token-button"),
    accountPanel: document.getElementById("account-panel"),
    accountName: document.getElementById("account-name"),
    accountEmail: document.getElementById("account-email"),
    accountOid: document.getElementById("account-oid"),
    accountTenant: document.getElementById("account-tenant"),
    tokenStatus: document.getElementById("token-status")
};

function setStatus(message, isError = false) {
    elements.status.textContent = message;
    elements.status.dataset.state = isError ? "error" : "normal";
}

function setTokenStatus(message, isError = false) {
    elements.tokenStatus.textContent = message;
    elements.tokenStatus.dataset.state = isError ? "error" : "normal";
}

function showSignedInAccount(account) {
    const claims = account.idTokenClaims || {};

    elements.accountName.textContent =
        claims.name || account.name || "Microsoft account";

    elements.accountEmail.textContent =
        claims.preferred_username || account.username || "Not provided";

    elements.accountOid.textContent =
        claims.oid || "Not present in ID token";

    elements.accountTenant.textContent =
        claims.tid || "Not present in ID token";

    elements.accountPanel.hidden = false;
    elements.loginButton.hidden = true;
    elements.logoutButton.hidden = false;
    elements.tokenButton.hidden = false;

    setStatus("Microsoft sign-in successful.");
}

function showSignedOut() {
    elements.accountPanel.hidden = true;
    elements.loginButton.hidden = false;
    elements.logoutButton.hidden = true;
    elements.tokenButton.hidden = true;

    setStatus("Sign in with your Microsoft account to continue.");
    setTokenStatus("No API access token acquired yet.");

    window.dispatchEvent(
        new Event("portfolio-admin-signed-out")
    );
}

// Verify administrator authorization with the backend.
async function verifyAdminAccess(accessToken) {
    setTokenStatus(
        "Checking administrator permissions with the server..."
    );

    try {
        const response = await fetch(ADMIN_API_URL, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok && data.authenticated === true) {
            setTokenStatus(
                "Server verified this Microsoft account as the authorized administrator."
            );

            window.dispatchEvent(
                new Event("portfolio-admin-authorized")
            );

            return true;
        }

        window.dispatchEvent(
            new Event("portfolio-admin-signed-out")
        );

        if (response.status === 401 || response.status === 403) {
            setTokenStatus(
                data.error || "Administrator authorization failed.",
                true
            );
            return false;
        }

        setTokenStatus(
            data.error ||
            `Admin API verification failed (HTTP ${response.status}).`,
            true
        );

        return false;

    } catch (error) {
        console.error("Admin API request failed:", error);

        window.dispatchEvent(
            new Event("portfolio-admin-signed-out")
        );

        setTokenStatus(
            "Unable to reach the Admin API. Check that the local API server is running.",
            true
        );

        return false;
    }
}

// Acquire the delegated API access token.
async function acquireApiToken() {
    const account = msalInstance.getActiveAccount();

    if (!account) {
        setTokenStatus("Please sign in first.", true);
        return false;
    }

    try {
        const result = await msalInstance.acquireTokenSilent({
            ...loginRequest,
            account
        });

        if (!result.accessToken) {
            setTokenStatus(
                "No API access token was returned.",
                true
            );
            return false;
        }

        return await verifyAdminAccess(result.accessToken);

    } catch (error) {
        if (error instanceof InteractionRequiredAuthError) {
            await msalInstance.acquireTokenRedirect({
                ...loginRequest,
                account
            });
            return false;
        }

        console.error("API token acquisition failed:", error);

        setTokenStatus(
            error.message || "Unable to acquire API access token.",
            true
        );

        return false;
    }
}

// Shared authenticated CMS request function.
async function requestAdminContent(
    collection,
    method = "GET",
    id = null,
    body = null,
    status = null
) {
    if (!["projects", "blogs"].includes(collection)) {
        throw new Error("Invalid content collection.");
    }

    const account = msalInstance.getActiveAccount();

    if (!account) {
        throw new Error("Please sign in before accessing content.");
    }

    const tokenResult = await msalInstance.acquireTokenSilent({
        ...loginRequest,
        account
    });

    if (!tokenResult.accessToken) {
        throw new Error("Unable to acquire an API access token.");
    }

    let url = `${ADMIN_CONTENT_API}/${collection}`;

    if (id) {
        url += `/${encodeURIComponent(id)}`;
    }

    if (status) {
        if (
            method !== "GET" ||
            id ||
            !["draft", "published"].includes(status)
        ) {
            throw new Error("Invalid content filter.");
        }

        url += `?status=${encodeURIComponent(status)}`;
    }

    const headers = {
        Authorization: `Bearer ${tokenResult.accessToken}`
    };

    const options = {
        method,
        headers
    };

    if (body !== null) {
        headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.error ||
            `CMS request failed: HTTP ${response.status}`
        );
    }

    return data;
}

// Start Microsoft authentication.
async function startAuthentication() {
    try {
        await msalInstance.initialize();

        const redirectResult =
            await msalInstance.handleRedirectPromise();

        if (redirectResult?.account) {
            msalInstance.setActiveAccount(redirectResult.account);
        }

        let account = msalInstance.getActiveAccount();

        if (!account) {
            const accounts = msalInstance.getAllAccounts();

            if (accounts.length === 1) {
                account = accounts[0];
                msalInstance.setActiveAccount(account);
            }
        }

        if (account) {
            showSignedInAccount(account);

            if (redirectResult?.accessToken) {
                await verifyAdminAccess(redirectResult.accessToken);
            } else {
                await acquireApiToken();
            }
        } else {
            showSignedOut();
        }

    } catch (error) {
        console.error(
            "Authentication initialization failed:",
            error
        );

        showSignedOut();

        setStatus(
            error.message || "Authentication initialization failed.",
            true
        );
    }
}

// Microsoft sign-in.
elements.loginButton.addEventListener("click", async () => {
    try {
        await msalInstance.loginRedirect(loginRequest);
    } catch (error) {
        console.error("Microsoft sign-in failed:", error);

        setStatus(
            error.message || "Microsoft sign-in failed.",
            true
        );
    }
});

// Microsoft sign-out.
elements.logoutButton.addEventListener("click", async () => {
    try {
        await msalInstance.logoutRedirect({
            account: msalInstance.getActiveAccount(),
            postLogoutRedirectUri: REDIRECT_URI
        });
    } catch (error) {
        console.error("Sign-out failed:", error);

        setStatus(
            error.message || "Sign-out failed.",
            true
        );
    }
});

// Retry API verification.
elements.tokenButton.addEventListener("click", acquireApiToken);

// Expose safe CMS methods.
// MSAL instance and access tokens are never exposed.
window.portfolioAdmin = Object.freeze({

    listContent: (collection, status = null) =>
        requestAdminContent(
            collection,
            "GET",
            null,
            null,
            status
        ),

    getContent: (collection, id) =>
        requestAdminContent(
            collection,
            "GET",
            id
        ),

    createContent: (collection, content) =>
        requestAdminContent(
            collection,
            "POST",
            null,
            content
        ),

    updateContent: (collection, id, changes) =>
        requestAdminContent(
            collection,
            "PUT",
            id,
            changes
        ),

    deleteContent: (collection, id) =>
        requestAdminContent(
            collection,
            "DELETE",
            id
        )
});

// Initialize authentication after registering all event handlers.
startAuthentication();
