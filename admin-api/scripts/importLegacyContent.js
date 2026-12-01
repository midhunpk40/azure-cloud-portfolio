
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "../..");

const SOURCES = {
    projects: path.join(ROOT, "projects-data.js"),
    blogs: path.join(ROOT, "blog-data.js")
};

const DESTINATIONS = {
    projects: path.join(ROOT, "admin-api", "data", "projects"),
    blogs: path.join(ROOT, "admin-api", "data", "blogs")
};

function loadLegacyArray(filePath, variableName) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Source file not found: ${filePath}`);
    }

    const source = fs.readFileSync(filePath, "utf8");

    const sandbox = {
        window: {}
    };

    vm.createContext(sandbox);

    vm.runInContext(source, sandbox, {
        timeout: 5000,
        filename: path.basename(filePath)
    });

    const data = sandbox.window[variableName];

    if (!Array.isArray(data)) {
        throw new Error(`${variableName} is not a valid array.`);
    }

    return JSON.parse(JSON.stringify(data));
}

function importCollection(name, variableName) {
    const items = loadLegacyArray(SOURCES[name], variableName);
    const destination = DESTINATIONS[name];

    fs.mkdirSync(destination, { recursive: true });

    const seenIds = new Set();

    for (const item of items) {
        if (!item.id || typeof item.id !== "string") {
            throw new Error(`Invalid ${name} item: missing ID.`);
        }

        if (seenIds.has(item.id)) {
            throw new Error(`Duplicate ${name} ID: ${item.id}`);
        }

        seenIds.add(item.id);

        const outputPath = path.join(
            destination,
            `${item.id}.json`
        );

        if (fs.existsSync(outputPath)) {
            throw new Error(
                `Destination already exists. Refusing to overwrite: ${outputPath}`
            );
        }

        const output = {
            ...item,
            status: "published"
        };

        fs.writeFileSync(
            outputPath,
            JSON.stringify(output, null, 2) + "\n",
            "utf8"
        );
    }

    return items.length;
}

function main() {
    const projectCount = importCollection(
        "projects",
        "PROJECTS_DATA"
    );

    const blogCount = importCollection(
        "blogs",
        "BLOG_DATA"
    );

    console.log("Legacy content import completed.");
    console.log(`Projects imported: ${projectCount}`);
    console.log(`Blogs imported: ${blogCount}`);
    console.log("Original website files were not modified.");
}

try {
    main();
} catch (error) {
    console.error("Import failed:", error.message);
    process.exitCode = 1;
}
