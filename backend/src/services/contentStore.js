"use strict";

const path = require("node:path");

require("dotenv").config({
    path: path.resolve(__dirname, "../../.env")
});

const {
    BlobServiceClient
} = require("@azure/storage-blob");

const {
    DefaultAzureCredential
} = require("@azure/identity");

const {
    validateContent
} = require("../shared/contentValidation");

let containerClient;

function getContainerClient() {
    if (containerClient) return containerClient;

    const accountName = process.env.CMS_STORAGE_ACCOUNT_NAME;
    const containerName =
        process.env.CMS_STORAGE_CONTAINER || "portfolio-cms";

    if (!accountName) {
        throw new Error(
            "CMS_STORAGE_ACCOUNT_NAME is not configured. Check admin-api/.env or Azure Function App settings."
        );
    }

    const credential = new DefaultAzureCredential();

    const serviceClient = new BlobServiceClient(
        `https://${accountName}.blob.core.windows.net`,
        credential
    );

    containerClient =
        serviceClient.getContainerClient(containerName);

    return containerClient;
}

function validateCollection(collection) {
    if (!["projects", "blogs"].includes(collection)) {
        const error = new Error("Invalid content collection.");
        error.statusCode = 400;
        throw error;
    }
}

function validateId(id) {
    if (
        typeof id !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
    ) {
        const error = new Error("Invalid content ID.");
        error.statusCode = 400;
        throw error;
    }

    return id;
}

function getBlobName(collection, id) {
    validateCollection(collection);
    validateId(id);

    return `${collection}/${id}.json`;
}

function getBlobClient(collection, id) {
    return getContainerClient().getBlockBlobClient(
        getBlobName(collection, id)
    );
}

function handleValidation(content, collection) {
    try {
        return validateContent(collection, content);
    } catch (error) {
        error.statusCode = 400;
        throw error;
    }
}

function isNotFound(error) {
    return error.statusCode === 404 ||
        error.code === "BlobNotFound" ||
        error.code === "ContainerNotFound";
}

function isConflict(error) {
    return error.statusCode === 409 ||
        error.statusCode === 412 ||
        error.code === "BlobAlreadyExists";
}

async function streamToBuffer(stream) {
    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
}

async function readRecord(collection, id) {
    const blob = getBlobClient(collection, id);

    try {
        const response = await blob.download();

        const buffer = await streamToBuffer(
            response.readableStreamBody
        );

        return {
            item: JSON.parse(buffer.toString("utf8")),
            etag: response.etag
        };
    } catch (error) {
        if (isNotFound(error)) {
            return null;
        }

        throw error;
    }
}

async function listContent(collection, options = {}) {
    validateCollection(collection);

    const container = getContainerClient();
    const prefix = `${collection}/`;

    const items = [];

    for await (const blob of container.listBlobsFlat({ prefix })) {
        if (!blob.name.endsWith(".json")) continue;

        const id = blob.name.slice(prefix.length, -5);

        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
            continue;
        }

        const record = await readRecord(collection, id);

        if (!record) continue;

        if (
            options.status &&
            record.item.status !== options.status
        ) {
            continue;
        }

        items.push(record.item);
    }

    return items.sort((a, b) =>
        String(a.title || "").localeCompare(
            String(b.title || "")
        )
    );
}

async function getContent(collection, id) {
    validateCollection(collection);
    validateId(id);

    const record = await readRecord(collection, id);

    return record ? record.item : null;
}

async function createContent(collection, content) {
    validateCollection(collection);

    const validated = handleValidation(content, collection);
    const id = validateId(validated.id);

    const output = {
        ...validated,
        status: validated.status || "draft"
    };

    const blob = getBlobClient(collection, id);

    try {
        await blob.uploadData(
            Buffer.from(JSON.stringify(output, null, 2) + "\n"),
            {
                blobHTTPHeaders: {
                    blobContentType: "application/json; charset=utf-8"
                },
                conditions: {
                    ifNoneMatch: "*"
                }
            }
        );
    } catch (error) {
        if (isConflict(error)) {
            const conflict = new Error(
                "Content with this ID already exists."
            );
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    }

    return output;
}

async function updateContent(collection, id, changes) {
    validateCollection(collection);
    validateId(id);

    if (
        !changes ||
        typeof changes !== "object" ||
        Array.isArray(changes)
    ) {
        const error = new Error("Changes must be a valid object.");
        error.statusCode = 400;
        throw error;
    }

    const existing = await readRecord(collection, id);

    if (!existing) {
        return null;
    }

    if (
        changes.id !== undefined &&
        changes.id !== existing.item.id
    ) {
        const error = new Error("Content ID cannot be changed.");
        error.statusCode = 400;
        throw error;
    }

    const updated = {
        ...existing.item,
        ...changes,
        id: existing.item.id
    };

    const validated = handleValidation(updated, collection);

    const output = {
        ...validated,
        id: existing.item.id
    };

    const blob = getBlobClient(collection, id);

    try {
        await blob.uploadData(
            Buffer.from(JSON.stringify(output, null, 2) + "\n"),
            {
                blobHTTPHeaders: {
                    blobContentType: "application/json; charset=utf-8"
                },
                conditions: {
                    ifMatch: existing.etag
                }
            }
        );
    } catch (error) {
        if (isConflict(error)) {
            const conflict = new Error(
                "Content changed during the update. Reload and try again."
            );
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    }

    return output;
}

async function deleteContent(collection, id) {
    validateCollection(collection);
    validateId(id);

    const existing = await readRecord(collection, id);

    if (!existing) {
        return false;
    }

    const blob = getBlobClient(collection, id);

    try {
        await blob.delete({
            conditions: {
                ifMatch: existing.etag
            }
        });

        return true;
    } catch (error) {
        if (isNotFound(error)) {
            return false;
        }

        if (isConflict(error)) {
            const conflict = new Error(
                "Content changed during deletion. Reload and try again."
            );
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    }
}

module.exports = {
    listContent,
    getContent,
    createContent,
    updateContent,
    deleteContent
};
