"use strict";

(() => {
    const API_BASE = (
        window.APP_CONFIG?.CMS_API_BASE ||
        (["localhost", "127.0.0.1"].includes(window.location.hostname)
            ? "http://localhost:7073"
            : window.APP_CONFIG?.API_BASE || "")
    ).replace(/\/+$/, "");

    window.BLOG_DATA_READY = (async () => {
        if (!API_BASE) {
            console.info("CMS blog API not configured. Using local blog data.");
            return false;
        }

        try {
            const response = await fetch(
                `${API_BASE}/api/portfolio-content/blogs`,
                {
                    method: "GET",
                    headers: { "Accept": "application/json" },
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(`Blog API returned HTTP ${response.status}`);
            }

            const result = await response.json();

            if (!Array.isArray(result.items)) {
                throw new Error("Blog API response has an invalid items array.");
            }

            const publishedArticles = result.items
                .filter(article =>
                    article &&
                    article.id &&
                    article.title &&
                    article.status === "published"
                )
                .map(article => ({
                    ...article,
                    category: article.category || "General",
                    date: article.date || "",
                    readTime: article.readTime || "",
                    excerpt: article.excerpt || "",
                    tags: Array.isArray(article.tags) ? article.tags : [],
                    relatedIds: Array.isArray(article.relatedIds)
                        ? article.relatedIds
                        : [],
                    content: article.content || ""
                }))
                .sort((a, b) => {
                    const dateA = Date.parse(a.date) || 0;
                    const dateB = Date.parse(b.date) || 0;
                    return dateB - dateA;
                });

            window.BLOG_DATA = publishedArticles;

            console.info(
                `CMS blog integration loaded ${publishedArticles.length} published articles.`
            );

            return true;
        } catch (error) {
            console.error(
                "CMS blog integration failed. Keeping local blog data:",
                error
            );

            return false;
        }
    })();
})();
