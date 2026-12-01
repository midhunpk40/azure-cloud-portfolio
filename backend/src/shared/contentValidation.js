
const sanitizeHtml = require("sanitize-html");

const BLOG_HTML_OPTIONS = {
    allowedTags: [
        "h3", "h4", "h5",
        "p", "br", "strong", "b", "em", "i",
        "code", "pre",
        "div", "span",
        "ol", "ul", "li",
        "blockquote", "a"
    ],
    allowedAttributes: {
        a: ["href", "target", "rel"],
        div: ["class"],
        span: ["class"],
        code: ["class"],
        pre: ["class"]
    },
    allowedClasses: {
        div: [
            "blog-callout",
            "blog-spec-grid",
            "blog-spec-item"
        ],
        span: [
            "blog-ordered-list",
            "blog-checklist"
        ],
        code: [],
        pre: []
    },
    allowedSchemes: ["https", "http", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
        a: sanitizeHtml.simpleTransform(
            "a",
            {
                target: "_blank",
                rel: "noopener noreferrer"
            },
            true
        )
    }
};

const PROJECT_FIELDS = [
    "id", "title", "category", "featured",
    "subtitle", "shortDescription", "fullDescription",
    "highlights", "techStack", "icon",
    "pdfUrl", "githubUrl", "liveUrl",
    "documentation", "status"
];

const BLOG_FIELDS = [
    "id", "title", "category", "featured",
    "date", "readTime", "author", "authorRole",
    "excerpt", "tags", "relatedIds",
    "content", "status"
];

function fail(message) {
    throw new Error(message);
}

function checkText(value, field, maxLength, required = false) {
    if (required && (typeof value !== "string" || !value.trim())) {
        fail(`${field} is required.`);
    }

    if (value !== undefined && typeof value !== "string") {
        fail(`${field} must be text.`);
    }

    if (typeof value === "string" && value.length > maxLength) {
        fail(`${field} exceeds the maximum length of ${maxLength}.`);
    }

    return value;
}

function checkBoolean(value, field) {
    if (value !== undefined && typeof value !== "boolean") {
        fail(`${field} must be true or false.`);
    }
}

function checkStringArray(value, field, maxItems, maxLength) {
    if (value === undefined) return;

    if (
        !Array.isArray(value) ||
        value.length > maxItems ||
        value.some(item =>
            typeof item !== "string" ||
            !item.trim() ||
            item.length > maxLength
        )
    ) {
        fail(`${field} must be an array of valid text values.`);
    }
}

function checkUrl(value, field, options = {}) {
    if (value === undefined || value === null || value === "") {
        return;
    }

    if (typeof value !== "string" || value.length > 2048) {
        fail(`${field} must be a valid URL or path.`);
    }

    if (options.relative && /^reports\/[a-zA-Z0-9._-]+\.pdf$/.test(value)) {
        return;
    }

    let parsed;

    try {
        parsed = new URL(value);
    } catch {
        fail(`${field} must be a valid HTTPS URL.`);
    }

    if (parsed.protocol !== "https:") {
        fail(`${field} must use HTTPS.`);
    }

    if (parsed.username || parsed.password) {
        fail(`${field} cannot contain embedded credentials.`);
    }
}

function checkDocumentation(value) {
    if (value === undefined || value === null) return;

    if (typeof value !== "object" || Array.isArray(value)) {
        fail("documentation must be an object.");
    }

    checkText(value.overview, "documentation.overview", 10000);

    checkStringArray(value.steps, "documentation.steps", 100, 2000);

    if (value.environment !== undefined) {
        if (!Array.isArray(value.environment) || value.environment.length > 50) {
            fail("documentation.environment must be a valid array.");
        }

        for (const entry of value.environment) {
            if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
                fail("Invalid documentation environment entry.");
            }

            checkText(entry.label, "environment.label", 100, true);
            checkText(entry.value, "environment.value", 500, true);
        }
    }

    if (value.results !== undefined) {
        if (!Array.isArray(value.results) || value.results.length > 100) {
            fail("documentation.results must be a valid array.");
        }

        for (const result of value.results) {
            if (!result || typeof result !== "object" || Array.isArray(result)) {
                fail("Invalid documentation result.");
            }

            checkText(result.test, "results.test", 300, true);
            checkText(result.outcome, "results.outcome", 1000, true);

            if (
                result.status !== undefined &&
                !["Pass", "Fail", "Warning", "Pending"].includes(result.status)
            ) {
                fail("Invalid documentation result status.");
            }
        }
    }
}

function sanitizeBlogContent(content) {
    if (typeof content !== "string") {
        fail("Blog content must be HTML text.");
    }

    if (content.length > 100000) {
        fail("Blog content exceeds 100000 characters.");
    }

    return sanitizeHtml(content, BLOG_HTML_OPTIONS);
}

function validateCommon(content) {
    if (!content || typeof content !== "object" || Array.isArray(content)) {
        fail("Content must be a valid object.");
    }

    if (
        typeof content.id !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(content.id)
    ) {
        fail("Content ID is invalid.");
    }

    checkText(content.title, "title", 200, true);
    checkText(content.category, "category", 100, true);

    checkBoolean(content.featured, "featured");

    if (
        content.status !== undefined &&
        !["draft", "published"].includes(content.status)
    ) {
        fail("Status must be draft or published.");
    }
}

function validateProject(content) {
    validateCommon(content);

    checkText(content.subtitle, "subtitle", 500);
    checkText(content.shortDescription, "shortDescription", 1000);
    checkText(content.fullDescription, "fullDescription", 10000);
    checkText(content.icon, "icon", 50);

    checkStringArray(content.highlights, "highlights", 30, 500);
    checkStringArray(content.techStack, "techStack", 50, 100);

    checkUrl(content.pdfUrl, "pdfUrl", { relative: true });
    checkUrl(content.githubUrl, "githubUrl");
    checkUrl(content.liveUrl, "liveUrl");

    checkDocumentation(content.documentation);

    for (const key of Object.keys(content)) {
        if (!PROJECT_FIELDS.includes(key)) {
            fail(`Unexpected project field: ${key}`);
        }
    }

    return content;
}

function validateBlog(content) {
    validateCommon(content);

    checkText(content.date, "date", 50, true);
    checkText(content.readTime, "readTime", 50);
    checkText(content.author, "author", 100);
    checkText(content.authorRole, "authorRole", 150);
    checkText(content.excerpt, "excerpt", 1000, true);

    checkStringArray(content.tags, "tags", 30, 50);
    checkStringArray(content.relatedIds, "relatedIds", 30, 100);

    for (const key of Object.keys(content)) {
        if (!BLOG_FIELDS.includes(key)) {
            fail(`Unexpected blog field: ${key}`);
        }
    }

    return {
        ...content,
        content: sanitizeBlogContent(content.content)
    };
}

function validateContent(collection, content) {
    if (collection === "projects") {
        return validateProject(content);
    }

    if (collection === "blogs") {
        return validateBlog(content);
    }

    fail("Invalid content collection.");
}

module.exports = {
    validateContent,
    sanitizeBlogContent
};
