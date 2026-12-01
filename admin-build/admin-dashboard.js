
(() => {
    "use strict";

    const api = window.portfolioAdmin;

    const state = {
        collection: "projects",
        items: [],
        editingId: null,
        authorized: false,
        busy: false
    };

    const $ = id => document.getElementById(id);

    const dashboard = $("cms-dashboard");
    const list = $("content-list");
    const status = $("dashboard-status");
    const form = $("content-form");

    function setStatus(message, error = false) {
        status.textContent = message;
        status.style.color = error ? "#ff7777" : "";
    }

    function setBusy(value) {
        state.busy = value;

        dashboard.querySelectorAll("button, input, textarea, select")
            .forEach(element => {
                element.disabled = value;
            });
    }

    function showDashboard() {
        state.authorized = true;
        dashboard.hidden = false;
        loadContent();
    }

    function hideDashboard() {
        state.authorized = false;
        dashboard.hidden = true;
        state.items = [];
    }

    function escapeHtml(value = "") {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function updateCounters() {
        const projects = state.collection === "projects"
            ? state.items
            : [];

        $("project-count").textContent =
            state.collection === "projects"
                ? projects.length
                : $("project-count").textContent;

        $("blog-count").textContent =
            state.collection === "blogs"
                ? state.items.length
                : $("blog-count").textContent;

        $("draft-count").textContent =
            state.items.filter(item => item.status === "draft").length;
    }

    async function loadContent() {
        if (!state.authorized || state.busy) return;

        setBusy(true);
        setStatus("Loading content...");

        try {
            const [projects, blogs] = await Promise.all([
                api.listContent("projects"),
                api.listContent("blogs")
            ]);

            state.items = state.collection === "projects"
                ? projects
                : blogs;

            $("project-count").textContent = projects.length;
            $("blog-count").textContent = blogs.length;

            const drafts = [...projects, ...blogs]
                .filter(item => item.status === "draft").length;

            $("draft-count").textContent = drafts;

            renderContent();
            setStatus(`Loaded ${state.items.length} ${state.collection}.`);
        } catch (error) {
            setStatus(error.message || "Unable to load content.", true);
        } finally {
            setBusy(false);
        }
    }

    function renderContent() {
        const filter = $("status-filter").value;

        const items = state.items.filter(item =>
            filter === "all" || item.status === filter
        );

        if (!items.length) {
            list.innerHTML = "<p>No content found.</p>";
            return;
        }

        list.innerHTML = items.map(item => `
            <article class="content-card">
                <div>
                    <h3>${escapeHtml(item.title)}</h3>
                    <p>${escapeHtml(item.id)} · ${escapeHtml(item.category)}</p>
                    <span>${escapeHtml(item.status || "draft")}</span>
                </div>
                <div class="content-actions">
                    <button type="button" data-edit="${escapeHtml(item.id)}">Edit</button>
                    <button type="button" data-delete="${escapeHtml(item.id)}">Delete</button>
                </div>
            </article>
        `).join("");
    }

    function clearEditor() {
        form.reset();
        $("field-id").readOnly = false;
        $("editor-panel").hidden = true;
        state.editingId = null;
    }

    function openEditor(item = null) {
        form.reset();

        state.editingId = item ? item.id : null;

        $("editor-heading").textContent =
            item ? "Edit content" : "Create content";

        $("field-id").value = item?.id || "";
        $("field-id").readOnly = Boolean(item);

        $("field-title").value = item?.title || "";
        $("field-category").value = item?.category || "";
        $("field-status").value = item?.status || "draft";
        $("field-featured").checked = Boolean(item?.featured);

        const projectFields = $("project-fields");
        const blogFields = $("blog-fields");

        projectFields.hidden = state.collection !== "projects";
        blogFields.hidden = state.collection !== "blogs";

        if (state.collection === "projects") {
            $("field-subtitle").value = item?.subtitle || "";
            $("field-short-description").value =
                item?.shortDescription || "";
            $("field-full-description").value =
                item?.fullDescription || "";
            $("field-highlights").value =
                (item?.highlights || []).join("\n");
            $("field-tech-stack").value =
                (item?.techStack || []).join("\n");
            $("field-github-url").value = item?.githubUrl || "";
            $("field-live-url").value = item?.liveUrl || "";
            $("field-pdf-url").value = item?.pdfUrl || "";
        } else {
            $("field-date").value = item?.date || "";
            $("field-read-time").value = item?.readTime || "";
            $("field-author").value = item?.author || "";
            $("field-author-role").value = item?.authorRole || "";
            $("field-excerpt").value = item?.excerpt || "";
            $("field-tags").value = (item?.tags || []).join("\n");
            $("field-blog-content").value = item?.content || "";
        }

        $("editor-panel").hidden = false;
    }

    function lines(value) {
        return value.split("\n").map(x => x.trim()).filter(Boolean);
    }

    function collectContent() {
        const common = {
            id: $("field-id").value.trim(),
            title: $("field-title").value.trim(),
            category: $("field-category").value.trim(),
            status: $("field-status").value,
            featured: $("field-featured").checked
        };

        if (state.collection === "projects") {
            return {
                ...common,
                subtitle: $("field-subtitle").value.trim(),
                shortDescription:
                    $("field-short-description").value.trim(),
                fullDescription:
                    $("field-full-description").value.trim(),
                highlights: lines($("field-highlights").value),
                techStack: lines($("field-tech-stack").value),
                githubUrl: $("field-github-url").value.trim(),
                liveUrl: $("field-live-url").value.trim(),
                pdfUrl: $("field-pdf-url").value.trim() || null
            };
        }

        return {
            ...common,
            date: $("field-date").value.trim(),
            readTime: $("field-read-time").value.trim(),
            author: $("field-author").value.trim(),
            authorRole: $("field-author-role").value.trim(),
            excerpt: $("field-excerpt").value.trim(),
            tags: lines($("field-tags").value),
            relatedIds: [],
            content: $("field-blog-content").value
        };
    }

    async function saveContent(event) {
        event.preventDefault();

        if (!state.authorized || state.busy) return;

        const content = collectContent();

        if (!content.id || !content.title || !content.category) {
            setStatus("Complete the required fields.", true);
            return;
        }

        setBusy(true);

        try {
            if (state.editingId) {
                await api.updateContent(
                    state.collection,
                    state.editingId,
                    content
                );
            } else {
                await api.createContent(state.collection, content);
            }

            clearEditor();
            setStatus("Content saved successfully.");
        } catch (error) {
            setStatus(error.message || "Unable to save content.", true);
        } finally {
            setBusy(false);
        }

        await loadContent();
    }

    async function deleteContent(id) {
        if (!state.authorized || state.busy) return;

        if (!confirm(`Permanently delete "${id}"?`)) return;

        setBusy(true);

        try {
            await api.deleteContent(state.collection, id);
            setStatus("Content deleted.");
        } catch (error) {
            setStatus(error.message || "Unable to delete content.", true);
        } finally {
            setBusy(false);
        }

        await loadContent();
    }

    function switchCollection(collection) {
        state.collection = collection;
        clearEditor();

        document.querySelectorAll("[data-collection]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.collection === collection
            );
        });

        loadContent();
    }

    $("new-content-button").addEventListener("click", () => openEditor());

    $("refresh-button").addEventListener("click", loadContent);

    $("close-editor-button").addEventListener("click", clearEditor);

    $("status-filter").addEventListener("change", renderContent);

    $("save-draft-button").addEventListener("click", () => {
        $("field-status").value = "draft";
    });

    $("publish-button").addEventListener("click", () => {
        $("field-status").value = "published";
    });

    form.addEventListener("submit", saveContent);

    list.addEventListener("click", event => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            const item = state.items.find(
                entry => entry.id === editButton.dataset.edit
            );

            if (item) openEditor(item);
        }

        if (deleteButton) {
            deleteContent(deleteButton.dataset.delete);
        }
    });

    document.querySelectorAll("[data-collection]").forEach(button => {
        button.addEventListener("click", () => {
            switchCollection(button.dataset.collection);
        });
    });

    window.addEventListener("portfolio-admin-authorized", showDashboard);
    window.addEventListener("portfolio-admin-signed-out", hideDashboard);

    // Recover authorization if authentication completed before this script loaded.
    if (document.body.innerText.includes(
        "Server verified this Microsoft account"
    )) {
        showDashboard();
    }
})();
