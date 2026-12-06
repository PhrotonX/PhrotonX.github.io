const params = new URLSearchParams(window.location.search);
const id = params.get("id");

const storyboardRoot = document.querySelector("[data-storyboard]");
const storyboardCatalogTimers = [];
loadStoryboardItem(id, storyboardRoot.dataset.storyboardData);

class ImageModal{
    constructor() {
        this.modal = document.getElementById("image-modal") || this.createModal();
        this.closeBtn = this.modal.querySelector("#image-modal-close-btn");
        this.description = this.modal.querySelector("#image-modal-description");
        this.handler = this.modal.querySelector("#image-modal-handler");

        this.closeBtn.addEventListener("click", () => this.close());
        this.modal.addEventListener("click", event => {
            if (event.target === this.modal) this.close();
        });
        this.modal.addEventListener("close", () => {
            this.modal.style.display = "none";
        });
    }

    createModal() {
        const dialog = document.createElement("dialog");
        dialog.id = "image-modal";
        dialog.innerHTML = `
            <div class="absolute-header-wrapper">
                <button id="image-modal-close-btn" class="back-button button-circle button-icon" type="button" aria-label="Close image">
                    <span class="mif-cross-light mif-2x"></span>
                </button>
            </div>
            <div id="image-modal-handler-wrapper">
                <img id="image-modal-handler" alt="">
            </div>
            <p id="image-modal-description"></p>`;
        document.body.appendChild(dialog);
        return dialog;
    }

    open(image) {
        this.handler.src = image.src;
        this.handler.alt = image.alt || "";
        this.description.textContent = image.alt || "";
        this.modal.style.display = "block";
        if (!this.modal.open) this.modal.showModal();
    }

    close() {
        if (this.modal.open) this.modal.close();
        this.modal.style.display = "none";
    }
}

const modal = new ImageModal();


async function loadStoryboardItem(itemId, jsonPath){
    const json = await loadJSON(jsonPath);

    var descriptionList = document.getElementById("description");
    
    const records = json.item || json.items || [];
    const item = records.find(record => record.id === itemId) ||
        records.find(record => record.id.includes(itemId));

    if (!item) {
        document.getElementById("app-name").innerText = "Project not found";
        document.body.dataset.ready = "true";
        return;
    }

    // Set app names
    document.getElementById("title").innerHTML = item.title + " - Charles Martin's Portfolio";
    document.getElementById("app-name").innerHTML = item.title;
    const date = item.date?.[0] || {};
    const category = item.category || "Uncategorized";
    document.getElementById("project-category").innerText = category;
    document.getElementById("project-date").innerText = `${getMonthName(date.month) || ""}${" "+date.day || ""}, ${date.year || ""} · ${date.progress || ""}`.trim();
    
    // Set description
    (item.description || []).forEach(description => {
        var descriptionParagraph = document.createElement("li");
        descriptionParagraph.innerHTML = description;

        descriptionList.appendChild(descriptionParagraph);
    });

    renderStoryboardActions(item);
    await renderStoryboardCatalogSections(item);
    initializeStoryboardNavigation();

    renderStoryboardGallery(item);

    renderStoryboardNotes(item);

    function initializeStoryboardNavigation() {
        document.querySelectorAll(".storyboard-command a").forEach(link => {
            link.addEventListener("click", event => {
                const target = document.querySelector(link.getAttribute("href"));
                if (!target) return;

                event.preventDefault();
                target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
            });
        });
    }

    document.body.dataset.ready = "true";
}

function renderStoryboardNotes(item){
    var notes = document.getElementById("notes-list");

    if(item.notes != null){
        for(let i = 0; i < item.notes.length; i++){
            var noteItem = document.createElement("li");

            noteItem.innerHTML = item.notes[i];

            notes.appendChild(noteItem);
        }
    }
}

function renderStoryboardGallery(item) {
    const gallery = document.getElementById("gallery");
    const imageContainer = document.getElementById("gallery-carousel");
    const controls = gallery.querySelector(".gallery-controls");
    document.getElementById("gallery-indicators").replaceChildren();
    const images = item.images || [];
    const isGrid = item.galleryIsGrid !== false;
    gallery.querySelector(".gallery-heading > span:first-child").textContent =
        isGrid ? "Gallery" : "GALLERY";

    imageContainer.replaceChildren();
    imageContainer.classList.toggle("is-grid", isGrid);
    gallery.classList.toggle("is-grid", isGrid);
    controls.hidden = isGrid;
    document.getElementById("gallery-count").textContent = isGrid
        ? ""
        : `${images.length} IMAGE${images.length === 1 ? "" : "S"}`;

    if(images.length == 0){
        gallery.style["display"] = "none";
        var galleryTab = document.getElementById("gallery-tab");
        galleryTab.style["display"] = "none";
        return;
    }

    if (isGrid) {
        images.forEach((image, index) => {
            const tile = document.createElement("button");
            tile.type = "button";
            tile.className = "gallery-grid-tile tile item-tile catalog-tile wide";
            tile.setAttribute("aria-label", `View ${image.alt || `${item.title} image ${index + 1}`}`);

            const viewport = document.createElement("span");
            viewport.className = "tile-image-viewport";
            const thumbnail = document.createElement("img");
            thumbnail.className = "tile-thumbnail current";
            thumbnail.src = image.src;
            thumbnail.alt = "";
            viewport.appendChild(thumbnail);
            tile.appendChild(viewport);

            const info = document.createElement("span");
            info.className = "tile-info";
            const title = document.createElement("span");
            title.className = "title";
            title.textContent = image.alt || `${item.title} image ${index + 1}`;
            // info.appendChild(title);
            // tile.appendChild(info);
            tile.addEventListener("click", () => modal.open(image));
            imageContainer.appendChild(tile);
        });

        updateStoryboardGalleryGrid();
        return;
    }

    images.forEach((image, index) => {
        const galleryItem = document.createElement("img");
        galleryItem.src = image.src;
        galleryItem.alt = image.alt || `${item.title} image ${index + 1}`;
        galleryItem.dataset.index = String(index);
        galleryItem.addEventListener("click", () => modal.open(image));
        imageContainer.appendChild(galleryItem);

        const indicator = document.createElement("button");
        indicator.type = "button";
        indicator.className = "gallery-indicator";
        indicator.setAttribute("aria-label", `Show image ${index + 1}`);
        indicator.addEventListener("click", () => {
            galleryItem.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
        });
        document.getElementById("gallery-indicators").appendChild(indicator);
    });

    const previous = document.getElementById("gallery-previous");
    const next = document.getElementById("gallery-next");
    const updateGalleryState = () => {
        const index = Math.round(imageContainer.scrollLeft / imageContainer.clientWidth);
        document.querySelectorAll(".gallery-indicator").forEach((indicator, indicatorIndex) => {
            indicator.classList.toggle("is-selected", indicatorIndex === index);
        });
        previous.disabled = index <= 0 || !images.length;
        next.disabled = index >= images.length - 1 || !images.length;
    };

    previous.addEventListener("click", () => {
        imageContainer.scrollBy({ left: -imageContainer.clientWidth, behavior: "smooth" });
    });
    next.addEventListener("click", () => {
        imageContainer.scrollBy({ left: imageContainer.clientWidth, behavior: "smooth" });
    });
    imageContainer.addEventListener("scroll", updateGalleryState, { passive: true });
    updateGalleryState();
}

function updateStoryboardGalleryGrid() {
    const gallery = document.getElementById("gallery");
    const grid = document.getElementById("gallery-carousel");
    if (!gallery?.classList.contains("is-grid") || !grid) return;

    if (window.matchMedia("(max-width: 700px)").matches) {
        gallery.style.removeProperty("width");
        grid.style.removeProperty("width");
        grid.style.removeProperty("--gallery-tile-height");
        grid.style.removeProperty("--gallery-row-count");
        grid.querySelectorAll(".gallery-grid-tile").forEach(tile => {
            tile.style.removeProperty("height");
            tile.style.removeProperty("width");
            tile.style.removeProperty("grid-row");
            tile.style.removeProperty("grid-column");
        });
        return;
    }

    const unit = Math.min(48, Math.max(32, window.innerWidth * 0.05));
    const tileHeight = unit * 2 + 4;
    const gap = parseFloat(getComputedStyle(grid).rowGap) || 4;
    const columnGap = parseFloat(getComputedStyle(grid).columnGap) || 0;
    const heading = gallery.querySelector(".gallery-heading");
    const headingHeight = heading.getBoundingClientRect().height;
    const headingMargin = parseFloat(getComputedStyle(heading).marginBottom) || 0;
    const availableHeight = Math.max(1, gallery.clientHeight - headingHeight - headingMargin);
    const rows = Math.max(1, Math.floor((availableHeight + gap) / (tileHeight + gap)));
    const tileCount = grid.querySelectorAll(".gallery-grid-tile").length;
    const columns = Math.max(1, Math.ceil(tileCount / rows));
    const tileWidth = unit * 4 + 12;
    const matrixWidth = columns * tileWidth + (columns - 1) * columnGap;
    const galleryWidth = Math.max(tileWidth, matrixWidth);

    grid.style.setProperty("--gallery-tile-height", `${tileHeight}px`);
    grid.style.setProperty("--gallery-row-count", rows);
    grid.style.width = `${galleryWidth}px`;
    gallery.style.width = `${galleryWidth}px`;
    grid.querySelectorAll(".gallery-grid-tile").forEach((tile, index) => {
        tile.style.height = `${tileHeight}px`;
        tile.style.width = `${tileWidth}px`;
        tile.style.gridRow = `${(index % rows) + 1}`;
        tile.style.gridColumn = `${Math.floor(index / rows) + 1}`;
    });
}

window.addEventListener("resize", () => {
    window.requestAnimationFrame(updateStoryboardGalleryGrid);
});

async function renderStoryboardCatalogSections(item) {
    const container = document.getElementById("storyboard-catalog-sections");
    if (!container) return;

    container.replaceChildren();
    storyboardCatalogTimers.forEach(timer => window.clearInterval(timer));
    storyboardCatalogTimers.length = 0;
    const sections = [];
    const skills = Array.isArray(item.skills) ? item.skills : [];
    if (skills.length) {
        const source = container.dataset.catalogSource;
        let skillData = {};
        try {
            skillData = source ? await loadJSON(source) : {};
        } catch (error) {
            console.warn(`Unable to load storyboard catalog source: ${source}`, error);
        }
        const skillItems = skillData.item || skillData.items || [];
        const skillsById = new Map(skillItems.map(skill => [skill.id, skill]));
        const resolvedSkills = skills
            .map(skill => typeof skill === "string" ? skill : skill.id)
            .map(skillId => skillsById.get(skillId))
            .filter(skill => skill && !skill.hidden);

        if (resolvedSkills.length) {
            sections.push(
                {
                    title: "Relevant Skills",
                    items: resolvedSkills
                }
            );
        }
    }

    (item.catalog_sections || []).forEach(section => {
        const sectionItems = Array.isArray(section.items)
            ? section.items.filter(entry => entry && !entry.hidden)
            : [];
        if (section.title && sectionItems.length) {
            sections.push({ title: section.title, items: sectionItems });
        }
    });

    sections.forEach(section => {
        const sectionElement = document.createElement("section");
        sectionElement.className = "category storyboard-catalog-section";

        const heading = document.createElement("h2");
        heading.textContent = section.title;
        sectionElement.appendChild(heading);

        const matrix = document.createElement("div");
        matrix.className = "tile-matrix storyboard-catalog-matrix";
        section.items.forEach(entry => matrix.appendChild(createStoryboardCatalogTile(entry)));
        sectionElement.appendChild(matrix);
        container.appendChild(sectionElement);
    });

    updateStoryboardCatalogMatrices();
    const hasSections = sections.length > 0;
    container.hidden = !hasSections;
    document.querySelector('.storyboard-command a[href="#storyboard-catalog-sections"]')
        ?.toggleAttribute("hidden", !hasSections);
}

function createStoryboardCatalogTile(item) {
    const tile = document.createElement("a");
    tile.className = "tile item-tile catalog-tile storyboard-catalog-tile wide";
    tile.href = item.href || (item.id
        ? `../skills/skill.html?id=${encodeURIComponent(item.id)}`
        : "#");
    tile.style.backgroundColor = item.color || "#00a3ee";
    tile.setAttribute("aria-label", `Open ${item.title || "catalog item"}`);

    const images = item.images || [];
    if (images.length) {
        const imageViewport = document.createElement("div");
        imageViewport.className = "tile-image-viewport";
        imageViewport.appendChild(createStoryboardCatalogImage(images[0]));
        tile.classList.add("has-thumbnail");
        tile.appendChild(imageViewport);
    }

    const tileInfo = document.createElement("div");
    tileInfo.className = "tile-info";
    const title = document.createElement("p");
    title.className = "title";
    title.textContent = item.title || "Untitled";
    tileInfo.appendChild(title);
    tile.appendChild(tileInfo);

    if (images.length > 1) {
        const imageViewport = tile.querySelector(".tile-image-viewport");
        const timer = window.setInterval(() => {
            const currentImage = imageViewport.querySelector(".tile-thumbnail.current");
            const nextIndex = (Number(imageViewport.dataset.index || 0) + 1) % images.length;
            const nextImage = createStoryboardCatalogImage(images[nextIndex]);
            nextImage.classList.add("next");
            imageViewport.appendChild(nextImage);
            imageViewport.dataset.index = String(nextIndex);
            window.requestAnimationFrame(() => nextImage.classList.add("is-covering"));
            window.setTimeout(() => {
                currentImage?.remove();
                nextImage.classList.remove("next", "is-covering");
                nextImage.classList.add("current");
            }, 760);
        }, 4200);
        storyboardCatalogTimers.push(timer);
    }

    return tile;

    function createStoryboardCatalogImage(imageData) {
        const image = document.createElement("img");
        image.className = "tile-thumbnail current";
        image.src = new URL(imageData.src, new URL(
            document.getElementById("storyboard-catalog-sections").dataset.catalogSource,
            document.baseURI
        )).href;
        image.alt = imageData.alt || "";
        return image;
    }
}

function updateStoryboardCatalogMatrices() {
    const isMobile = window.matchMedia("(max-width: 700px)").matches;
    const matrices = document.querySelectorAll(".storyboard-catalog-matrix");
    if (isMobile) {
        matrices.forEach(matrix => {
            matrix.style.removeProperty("height");
            matrix.style.removeProperty("--catalog-tile-height");
            matrix.style.removeProperty("--catalog-row-count");
            matrix.querySelectorAll(".catalog-tile").forEach(tile => {
                tile.style.removeProperty("height");
                tile.style.removeProperty("width");
                tile.style.removeProperty("grid-row");
                tile.style.removeProperty("grid-column");
            });
        });
        return;
    }

    const container = document.getElementById("storyboard-catalog-sections");
    if (!container || container.hidden) return;
    const article = container.closest("article");

    matrices.forEach(matrix => {
        const unit = Math.min(48, Math.max(32, window.innerWidth * 0.05));
        const tileHeight = unit * 2 + 4;
        const gap = parseFloat(getComputedStyle(matrix).gap) || 0;
        const availableHeight = Math.max(120,
            (article?.getBoundingClientRect().bottom || window.innerHeight) -
            matrix.getBoundingClientRect().top
        );
        const rows = Math.max(1, Math.floor((availableHeight + gap) / (tileHeight + gap)));

        matrix.style.height = `${availableHeight}px`;
        matrix.style.setProperty("--catalog-tile-height", `${tileHeight}px`);
        matrix.style.setProperty("--catalog-row-count", rows);
        matrix.querySelectorAll(".catalog-tile").forEach((tile, index) => {
            tile.style.height = `${tileHeight}px`;
            tile.style.width = `${unit * 4 + 12}px`;
            tile.style.gridRow = `${(index % rows) + 1}`;
            tile.style.gridColumn = `${Math.floor(index / rows) + 1}`;
        });
    });
}

window.addEventListener("resize", updateStoryboardCatalogMatrices);

function renderStoryboardActions(item) {
    const actions = document.getElementById("storyboard-actions");
    if (!actions) {
        return;
    }

    const buttons = item.buttons || item.button || [];
    actions.replaceChildren();

    buttons.forEach((button, index) => {
        const action = parseStoryboardAction(button.action);
        if (!action.href) {
            return;
        }

        const link = document.createElement("a");
        link.className = "storyboard-action-tile";
        link.href = action.href;
        link.target = button.target === "_blank" ? "_blank" : "_self";
        link.rel = link.target === "_blank" ? "noopener noreferrer" : "";
        link.style.setProperty("--storyboard-action-color", button.color || actionColors[index % actionColors.length]);
        link.setAttribute("aria-label", button.content || "Open project action");

        const label = document.createElement("span");
        label.textContent = button.content || "Open";
        link.appendChild(label);
        actions.appendChild(link);
    });

    const actionCount = actions.childElementCount;
    actions.dataset.actionCount = String(actionCount);
    updateStoryboardActionGrid(actions);
    actions.hidden = actions.childElementCount === 0;
    document.querySelector('.storyboard-command a[href="#storyboard-actions"]')
        ?.toggleAttribute("hidden", actions.hidden);
}

const actionColors = ["#087db3", "#245b73", "#3b7d5a", "#7d5a24"];
const actionGridObserver = new ResizeObserver(entries => {
    entries.forEach(({ target }) => updateStoryboardActionGrid(target));
});

function updateStoryboardActionGrid(actions) {
    if (!actions.childElementCount) {
        return;
    }

    const isMobile = window.matchMedia("(max-width: 700px)").matches;
    const actionSize = isMobile ? 112 : 140;
    actions.style.setProperty("--storyboard-action-tile-size", `${actionSize}px`);
}

function parseStoryboardAction(action) {
    if (typeof action !== "string") {
        return {};
    }

    const separator = action.indexOf("=");
    if (separator === -1) {
        return {};
    }

    return {
        [action.slice(0, separator)]: action.slice(separator + 1)
    };
}