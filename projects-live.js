"use strict";

(() => {
    const LOCAL_API = "http://localhost:7073";
    const API_BASE = (
        window.APP_CONFIG?.CMS_API_BASE ||
        (["localhost", "127.0.0.1"].includes(window.location.hostname)
            ? LOCAL_API
            : window.APP_CONFIG?.API_BASE || "")
    ).replace(/\/+$/, "");

    const escapeHTML = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);

    const safeURL = (value) => {
        if (!value) return "";
        try {
            const url = new URL(value, window.location.origin);
            return ["http:", "https:"].includes(url.protocol) ? url.href : "";
        } catch {
            return "";
        }
    };

    function getProjectDescription(project) {
        return project.shortDescription ||
            project.subtitle ||
            project.fullDescription ||
            "";
    }

    function getProjectCategory(project) {
        return project.category || "Cloud & DevOps";
    }

    function getProjectSearchText(project) {
        return [
            getProjectCategory(project),
            ...(Array.isArray(project.techStack) ? project.techStack : [])
        ].join(" ").toLowerCase();
    }

    function renderProjectCard(project) {
        const id = escapeHTML(project.id);
        const title = escapeHTML(project.title || "Untitled project");
        const category = escapeHTML(getProjectCategory(project));
        const description = escapeHTML(getProjectDescription(project));
        const techStack = Array.isArray(project.techStack)
            ? project.techStack
            : [];
        const techSummary = escapeHTML(techStack.slice(0, 6).join(", "));
        const icon = /^[a-z0-9-]+$/i.test(project.icon || "")
            ? project.icon
            : "cloud";
        const githubURL = safeURL(project.githubUrl);
        const pdfURL = safeURL(project.pdfUrl);

        return `
            <div class="glass-panel project-card"
                 data-id="${id}"
                 data-category="${escapeHTML(getProjectSearchText(project))}"
                 tabindex="0">
                <div class="project-card-header">
                    <div class="project-icon-box">
                        <i data-lucide="${icon}"></i>
                    </div>
                    <span class="project-category">${category}</span>
                </div>

                <div class="project-card-body">
                    <h3>${title}</h3>
                    <p>${description}</p>
                </div>

                <div class="project-card-footer">
                    <span class="project-tech-summary">${techSummary}</span>
                    <div class="project-card-actions">
                        <button class="btn-pdf-view"
                                data-id="${id}"
                                type="button"
                                title="View project documentation">
                            <i data-lucide="file-text"></i> Specs
                        </button>
                        <span class="project-more-btn" data-id="${id}">
                            Details
                            <i data-lucide="chevron-right"
                               style="height:14px;width:14px;"></i>
                        </span>
                    </div>
                </div>
                ${githubURL ? `
                    <a class="project-live-repo"
                       href="${escapeHTML(githubURL)}"
                       target="_blank"
                       rel="noopener noreferrer"
                       aria-label="View ${title} source code"
                       hidden></a>
                ` : ""}
                ${pdfURL ? `
                    <span class="project-has-pdf" hidden></span>
                ` : ""}
            </div>
        `;
    }

    function updateFeaturedProject(project) {
        const featuredCard = document.querySelector(".featured-project-card");
        if (!featuredCard) return;

        if (!project) {
            featuredCard.style.display = "none";
            return;
        }

        featuredCard.style.display = "";
        featuredCard.dataset.id = project.id;

        const title = featuredCard.querySelector(".featured-title");
        const description = featuredCard.querySelector(".featured-desc");

        if (title) {
            title.textContent = project.title || "Featured project";
        }

        if (description) {
            description.textContent = getProjectDescription(project);
        }

        const techSummary = featuredCard.querySelector(
            ".featured-tech-summary, .featured-tech-stack"
        );

        if (techSummary && Array.isArray(project.techStack)) {
            techSummary.textContent = project.techStack.join(", ");
        }

        const githubURL = safeURL(project.githubUrl);
        const liveURL = safeURL(project.liveUrl);

        if (githubURL) {
            featuredCard.querySelectorAll('a[href*="github.com"]').forEach(
                link => link.href = githubURL
            );
        }

        if (liveURL) {
            const liveLinks = featuredCard.querySelectorAll(
                'a[data-project-live], a.btn-live, a[href*="azurestaticapps.net"]'
            );

            liveLinks.forEach(link => link.href = liveURL);
        }
    }

    function applyProjectFilter(filter) {
        const normalizedFilter = (filter || "all").toLowerCase();
        const cards = document.querySelectorAll(".projects-grid .project-card");
        const featuredCard = document.querySelector(".featured-project-card");

        cards.forEach(card => {
            const category = (card.dataset.category || "").toLowerCase();

            const visible =
                normalizedFilter === "all" ||
                (normalizedFilter === "featured" && false) ||
                (normalizedFilter === "aws" && category.includes("aws")) ||
                (normalizedFilter === "azure" && category.includes("azure")) ||
                category.includes(normalizedFilter);

            card.style.display = visible ? "flex" : "none";
        });

        if (featuredCard) {
            const featuredCategory =
                (featuredCard.dataset.category || "").toLowerCase();

            const showFeatured =
                normalizedFilter === "all" ||
                normalizedFilter === "featured" ||
                (normalizedFilter === "azure" &&
                    (featuredCategory.includes("azure") ||
                     featuredCard.dataset.id === "project-azure-cloud-portfolio")) ||
                (normalizedFilter !== "aws" &&
                    normalizedFilter !== "azure" &&
                    normalizedFilter !== "featured" &&
                    featuredCategory.includes(normalizedFilter));

            featuredCard.style.display = showFeatured ? "" : "none";
        }
    }

    function setupDynamicFilters() {
        document.addEventListener("click", event => {
            const button = event.target.closest(".project-filter-btn");
            if (!button) return;

            const filter = button.dataset.filter || "all";

            document.querySelectorAll(".project-filter-btn").forEach(item => {
                item.classList.toggle("active", item === button);
            });

            applyProjectFilter(filter);
        });
    }

    async function loadProjects() {
        const grid = document.querySelector(".projects-grid");

        if (!grid || !API_BASE) {
            console.info(
                "Portfolio CMS: using the existing local project data."
            );
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE}/api/portfolio-content/projects`,
                {
                    method: "GET",
                    headers: { "Accept": "application/json" },
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(`Projects API returned HTTP ${response.status}`);
            }

            const result = await response.json();

            if (!Array.isArray(result.items)) {
                throw new Error("Projects API returned an invalid response.");
            }

            const projects = result.items.filter(project =>
                project &&
                typeof project.id === "string" &&
                project.status === "published"
            );

            if (projects.length === 0) {
                throw new Error("No published projects were returned.");
            }

            window.PROJECTS_DATA = projects;

            const featuredProject =
                projects.find(project => project.featured === true) || null;

            updateFeaturedProject(featuredProject);

            const standardProjects = projects.filter(
                project => project !== featuredProject
            );

            grid.innerHTML = standardProjects
                .map(renderProjectCard)
                .join("");

            if (window.lucide) {
                window.lucide.createIcons();
            }

            const activeFilter = document.querySelector(
                ".project-filter-btn.active"
            );

            applyProjectFilter(activeFilter?.dataset.filter || "all");

            console.info(
                `Portfolio CMS: loaded ${projects.length} published projects from Azure.`
            );

            document.dispatchEvent(new CustomEvent(
                "portfolio:projects-loaded",
                { detail: { count: projects.length } }
            ));

        } catch (error) {
            console.error(
                "Portfolio CMS: unable to load projects. Existing page data remains available.",
                error
            );
        }
    }

    setupDynamicFilters();

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadProjects, {
            once: true
        });
    } else {
        loadProjects();
    }
})();
