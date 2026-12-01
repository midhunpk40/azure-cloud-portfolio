
"use strict";

(() => {
    const api = window.portfolioAdmin;

    const state = {
        collection: "projects",
        items: [],
        editingId: null,
        authorized: false,
        busy: false
    };

    const $ = id => document.getElementById(id);

    const elements = {
        dashboard: $("cms-dashboard"),
        dashboardStatus: $("dashboard-status"),
        contentList: $("content-list"),
        projectCount: $("project-count"),
        blogCount: $("blog-count"),
        draftCount: $("draft-count"),
        filter: $("status-filter"),
        editor: $("editor-panel"),
        form: $("content-form"),
        editorHeading: $("editor-heading"),
        projectFields: $("project-fields"),
        blogFields: $("blog-fields"),
        newButton: $("new-content-button"),
        refreshButton: $("refresh-button"),
        closeEditorButton: $("close-editor-button"),
        saveDraftButton: $("save-draft-button"),
        publishButton: $("publish-button")
    };

    function setStatus(message, error = false) {
        elements.dashboardStatus.textContent = message;
        elements.dashboardStatus.dataset.state =
            error ? "error" : "normal";
    }

    function setBusy(busy) {
        state.busy = busy;

        document.querySelectorAll(
            "#cms-dashboard button, #cms-dashboard input, " +
            "#cms-dashboard textarea, #cms-dashboard select"
        ).forEach(control => {
            control.disabled = busy;
        });
    }

    function formatDate(value) {
        if (!value) return "";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? String(value)
            : date.toLocaleDateString();
    }

    function setValue(id, value) {
        const element = $(id);
        if (element) element.value = value ?? "";
    }

    function setChecked(id, value) {
        const element = $(id);
        if (element) element.checked = Boolean(value);
    }

    function getValue(id) {
        return $(id).value.trim();
    }

    function lines(value) {
        return value
            .split(/\r?\n/)
            .map(item => item.trim())
            .filter(Boolean);
    }

    function switchCollection(collection) {
        if (!["projects", "blogs"].includes(collection)) return;
        if (state.busy) return;

        state.collection = collection;

        document.querySelectorAll("[data-collection]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.collection === collection
            );
        });

        closeEditor();
        loadContent();
    }

    function updateCounters(projects, blogs) {
        const all = [...projects, ...blogs];

        elements.projectCount.textContent = projects.length;
        elements.blogCount.textContent = blogs.length;
        elements.draftCount.textContent =
            all.filter(item => item.status === "draft").length;
    }

    async function loadContent() {
        if (!state.authorized || state.busy) return;

        setBusy(true);
        setStatus("Loading portfolio content...");

        try {
            const [projectsResult, blogsResult] = await Promise.all([
                api.listContent("projects"),
                api.listContent("blogs")
            ]);

            const projects = projectsResult.items || [];
            const blogs = blogsResult.items || [];

            updateCounters(projects, blogs);

            const result = state.collection === "projects"
                ? projectsResult
                : blogsResult;

            let items = result.items || [];
            const filter = elements.filter.value;

            if (filter) {
                items = items.filter(item => item.status === filter);
            }

            state.items = items;
            renderContent(items);

            setStatus(`Loaded ${items.length} ${state.collection}.`);

        } catch (error) {
            console.error("Content loading failed:", error);

            setStatus(
                error.message || "Unable to load content.",
                true
            );

            elements.contentList.replaceChildren();

            const message = document.createElement("p");
            message.className = "empty-state";
            message.textContent =
                "Could not load content. Check the Admin API.";

            elements.contentList.appendChild(message);

        } finally {
            setBusy(false);
        }
    }

    function renderContent(items) {
        elements.contentList.replaceChildren();

        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "empty-state";
            empty.textContent = "No content found. Create your first item.";
            elements.contentList.appendChild(empty);
            return;
        }

        items.forEach(item => {
            const article = document.createElement("article");
            article.className = "content-item";

            const info = document.createElement("div");

            const heading = document.createElement("h3");
            heading.textContent = item.title || "Untitled";

            const description = document.createElement("p");
            description.textContent =
                `${item.id} · ${item.category || "Uncategorized"}` +
                (item.date ? ` · ${formatDate(item.date)}` : "");

            const badge = document.createElement("span");
            badge.className =
                `content-badge ${item.status === "draft" ? "draft" : ""}`;
            badge.textContent = item.status || "draft";

            info.append(heading, description, badge);

            const actions = document.createElement("div");
            actions.className = "content-item-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", () => {
                editContent(item.id);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-button";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", () => {
                deleteContent(item);
            });

            actions.append(editButton, deleteButton);
            article.append(info, actions);
            elements.contentList.appendChild(article);
        });
    }

    function clearForm() {
        elements.form.reset();

        setValue("field-id", "");
        setValue("field-title", "");
        setValue("field-category", "");
        setValue("field-status", "draft");

        setValue("project-subtitle", "");
        setValue("project-short-description", "");
        setValue("project-full-description", "");
        setValue("project-highlights", "");
        setValue("project-tech-stack", "");
        setValue("project-icon", "");
        setValue("project-pdf-url", "");
        setValue("project-github-url", "");
        setValue("project-live-url", "");
        setValue("project-documentation", "");

        setValue(
            "blog-date",
            new Date().toISOString().slice(0, 10)
        );
        setValue("blog-read-time", "");
        setValue("blog-author", "");
        setValue("blog-author-role", "");
        setValue("blog-excerpt", "");
        setValue("blog-tags", "");
        setValue("blog-related-ids", "");
        setValue("blog-content", "");

        setChecked("field-featured", false);
    }

    function openEditor() {
        elements.editor.hidden = false;
        elements.editor.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function closeEditor() {
        state.editingId = null;
        elements.editor.hidden = true;
        clearForm();
    }

    function newContent() {
        if (!state.authorized || state.busy) return;

        state.editingId = null;
        clearForm();

        const isProject = state.collection === "projects";

        elements.editorHeading.textContent =
            isProject ? "Create project" : "Create blog article";

        elements.projectFields.hidden = !isProject;
        elements.blogFields.hidden = isProject;

        elements.publishButton.textContent = "Publish content";

        openEditor();
    }

    function populateProject(item) {
        setValue("project-subtitle", item.subtitle);
        setValue("project-short-description", item.shortDescription);
        setValue("project-full-description", item.fullDescription);
        setValue("project-highlights", (item.highlights || []).join("\n"));
        setValue("project-tech-stack", (item.techStack || []).join("\n"));
        setValue("project-icon", item.icon);
        setValue("project-pdf-url", item.pdfUrl);
        setValue("project-github-url", item.githubUrl);
        setValue("project-live-url", item.liveUrl);

        setValue(
            "project-documentation",
            JSON.stringify(item.documentation || {
                overview: "",
                environment: [],
                steps: [],
                results: []
            }, null, 2)
        );
    }

    function populateBlog(item) {
        setValue("blog-date", item.date);
        setValue("blog-read-time", item.readTime);
        setValue("blog-author", item.author);
        setValue("blog-author-role", item.authorRole);
        setValue("blog-excerpt", item.excerpt);
        setValue("blog-tags", (item.tags || []).join("\n"));
        setValue("blog-related-ids", (item.relatedIds || []).join("\n"));
        setValue("blog-content", item.content);
    }

    async function editContent(id) {
        if (!state.authorized || state.busy) return;

        setBusy(true);
        setStatus("Loading content for editing...");

        try {
            const result = await api.getContent(state.collection, id);
            const item = result.item;

            if (!item) {
                throw new Error("Content not found.");
            }

            state.editingId = id;
            clearForm();

            setValue("field-id", item.id);
            setValue("field-title", item.title);
            setValue("field-category", item.category);
            setValue("field-status", item.status || "draft");
            setChecked("field-featured", item.featured);

            const isProject = state.collection === "projects";

            elements.projectFields.hidden = !isProject;
            elements.blogFields.hidden = isProject;

            if (isProject) {
                populateProject(item);
            } else {
                populateBlog(item);
            }

            elements.editorHeading.textContent =
                isProject ? "Edit project" : "Edit blog article";

            elements.publishButton.textContent = "Update content";

            openEditor();
            setStatus(`Editing: ${item.title}`);

        } catch (error) {
            console.error("Content edit failed:", error);
            setStatus(error.message || "Unable to open content.", true);

        } finally {
            setBusy(false);
        }
    }

    function buildContent(status) {
        const content = {
            id: getValue("field-id"),
            title: getValue("field-title"),
            category: getValue("field-category"),
            featured: $("field-featured").checked,
            status
        };

        if (state.collection === "projects") {
            let documentation = {};
            const documentationText = getValue("project-documentation");

            if (documentationText) {
                try {
                    documentation = JSON.parse(documentationText);
                } catch {
                    throw new Error(
                        "Documentation must contain valid JSON."
                    );
                }
            }

            Object.assign(content, {
                subtitle: getValue("project-subtitle"),
                shortDescription: getValue("project-short-description"),
                fullDescription: getValue("project-full-description"),
                highlights: lines(getValue("project-highlights")),
                techStack: lines(getValue("project-tech-stack")),
                icon: getValue("project-icon"),
                pdfUrl: getValue("project-pdf-url"),
                githubUrl: getValue("project-github-url"),
                liveUrl: getValue("project-live-url"),
                documentation
            });

        } else {
            Object.assign(content, {
                date: getValue("blog-date"),
                readTime: getValue("blog-read-time"),
                author: getValue("blog-author"),
                authorRole: getValue("blog-author-role"),
                excerpt: getValue("blog-excerpt"),
                tags: lines(getValue("blog-tags")),
                relatedIds: lines(getValue("blog-related-ids")),
                content: getValue("blog-content")
            });
        }

        return content;
    }

    async function saveContent(status) {
        if (!state.authorized || state.busy) return;

        let content;

        try {
            content = buildContent(status);
        } catch (error) {
            setStatus(error.message, true);
            return;
        }

        if (!content.id || !content.title || !content.category) {
            setStatus("ID, title and category are required.", true);
            return;
        }

        if (
            state.collection === "blogs" &&
            (!content.date || !content.excerpt || !content.content)
        ) {
            setStatus(
                "Blog date, excerpt and article content are required.",
                true
            );
            return;
        }

        setBusy(true);
        setStatus("Saving content...");

        try {
            let result;

            if (state.editingId) {
                result = await api.updateContent(
                    state.collection,
                    state.editingId,
                    content
                );
            } else {
                result = await api.createContent(
                    state.collection,
                    content
                );
            }

            closeEditor();
            setBusy(false);
            await loadContent();

            setStatus(result.message || "Content saved successfully.");

        } catch (error) {
            console.error("Content save failed:", error);
            setStatus(error.message || "Unable to save content.", true);

        } finally {
            setBusy(false);
        }
    }

    async function deleteContent(item) {
        if (!state.authorized || state.busy) return;

        const confirmed = window.confirm(
            `Permanently delete "${item.title}"?\n\n` +
            "This removes the local CMS JSON record. This action cannot be undone."
        );

        if (!confirmed) return;

        setBusy(true);
        setStatus("Deleting content...");

        try {
            const result = await api.deleteContent(
                state.collection,
                item.id
            );

            setBusy(false);
            await loadContent();

            setStatus(result.message || "Content deleted.");

        } catch (error) {
            console.error("Content deletion failed:", error);
            setStatus(error.message || "Unable to delete content.", true);

        } finally {
            setBusy(false);
        }
    }

    // Dashboard event handlers.
    document.querySelectorAll("[data-collection]").forEach(button => {
        button.addEventListener("click", () => {
            switchCollection(button.dataset.collection);
        });
    });

    elements.filter.addEventListener("change", loadContent);
    elements.newButton.addEventListener("click", newContent);
    elements.refreshButton.addEventListener("click", loadContent);
    elements.closeEditorButton.addEventListener("click", closeEditor);

    elements.form.addEventListener("submit", async event => {
        event.preventDefault();
        await saveContent($("field-status").value);
    });

    elements.saveDraftButton.addEventListener("click", async () => {
        $("field-status").value = "draft";
        await saveContent("draft");
    });

    // Publish button sets the status before submitting.
    elements.publishButton.addEventListener("click", () => {
        $("field-status").value = "published";
    });

    // Backend-verified authorization event.
    window.addEventListener("portfolio-admin-authorized", () => {
        state.authorized = true;
        elements.dashboard.hidden = false;
        setStatus("Administrator verified. Loading content...");
        loadContent();
    });

    window.addEventListener("portfolio-admin-signed-out", () => {
        state.authorized = false;
        elements.dashboard.hidden = true;
        closeEditor();
    });

    // Recover authorization if authentication completed before
    // this dashboard script registered its event listener.
    if (window.portfolioAdminAuthorized === true) {
        state.authorized = true;
        elements.dashboard.hidden = false;
        setStatus("Administrator verified. Loading content...");
        loadContent();
    }
})();
