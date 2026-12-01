"use strict";

const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const { BlobServiceClient } = require("@azure/storage-blob");
const { DefaultAzureCredential } = require("@azure/identity");

const ACCOUNT_NAME = process.env.CMS_STORAGE_ACCOUNT_NAME;
const CONTAINER_NAME = process.env.CMS_STORAGE_CONTAINER || "portfolio-cms";

const COLLECTIONS = ["projects", "blogs"];

function loadRecords() {
    const records = [];

    for (const collection of COLLECTIONS) {
        const directory = path.resolve(__dirname, `../data/${collection}`);

        if (!fs.existsSync(directory)) {
            throw new Error(`Source directory missing: ${directory}`);
        }

        const files = fs.readdirSync(directory)
            .filter(name => name.endsWith(".json"))
            .sort();

        if (files.length === 0) {
            throw new Error(`No JSON files found for ${collection}.`);
        }

        for (const filename of files) {
            const filePath = path.join(directory, filename);
            const content = JSON.parse(fs.readFileSync(filePath, "utf8"));

            if (!content.id || filename !== `${content.id}.json`) {
                throw new Error(`Filename and content ID mismatch: ${filename}`);
            }

            if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(content.id)) {
                throw new Error(`Invalid content ID: ${content.id}`);
            }

            records.push({
                collection,
                id: content.id,
                blobName: `${collection}/${content.id}.json`,
                content,
                data: Buffer.from(JSON.stringify(content, null, 2) + "\n")
            });
        }
    }

    const names = new Set();

    for (const record of records) {
        if (names.has(record.blobName)) {
            throw new Error(`Duplicate destination: ${record.blobName}`);
        }
        names.add(record.blobName);
    }

    return records;
}

async function main() {
    if (!ACCOUNT_NAME) {
        throw new Error("CMS_STORAGE_ACCOUNT_NAME is missing from .env.");
    }

    const apply = process.argv.includes("--apply");
    const records = loadRecords();

    console.log("\nAzure CMS content migration");
    console.log(`Storage account: ${ACCOUNT_NAME}`);
    console.log(`Container: ${CONTAINER_NAME}`);
    console.log(`Projects: ${records.filter(r => r.collection === "projects").length}`);
    console.log(`Blogs: ${records.filter(r => r.collection === "blogs").length}`);

    const credential = new DefaultAzureCredential();

    const service = new BlobServiceClient(
        `https://${ACCOUNT_NAME}.blob.core.windows.net`,
        credential
    );

    const container = service.getContainerClient(CONTAINER_NAME);

    console.log("\nChecking existing Azure blobs...");

    const conflicts = [];

    for (const record of records) {
        const blob = container.getBlockBlobClient(record.blobName);

        try {
            await blob.getProperties();
            conflicts.push(record.blobName);
            console.log(`EXISTS: ${record.blobName}`);
        } catch (error) {
            if (
                error.statusCode !== 404 &&
                error.code !== "BlobNotFound"
            ) {
                throw error;
            }

            console.log(`AVAILABLE: ${record.blobName}`);
        }
    }

    if (conflicts.length > 0) {
        throw new Error(
            `${conflicts.length} destination blob(s) already exist. No records were uploaded.`
        );
    }

    if (!apply) {
        console.log("\nDRY RUN COMPLETE.");
        console.log(`Ready to upload ${records.length} records.`);
        console.log("Nothing was uploaded or modified.");
        console.log("Run again with --apply to perform migration.");
        return;
    }

    console.log("\nUploading records...");

    let uploaded = 0;

    for (const record of records) {
        const blob = container.getBlockBlobClient(record.blobName);

        await blob.uploadData(record.data, {
            blobHTTPHeaders: {
                blobContentType: "application/json; charset=utf-8"
            },
            conditions: {
                ifNoneMatch: "*"
            }
        });

        uploaded++;
        console.log(`UPLOADED: ${record.blobName}`);
    }

    console.log("\nMIGRATION COMPLETED.");
    console.log(`Total uploaded: ${uploaded}`);
    console.log("Original local JSON files were not modified.");
}

main().catch(error => {
    console.error("\nMIGRATION FAILED:", error.message);
    process.exitCode = 1;
});
