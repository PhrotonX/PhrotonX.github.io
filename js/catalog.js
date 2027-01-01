import { getProficiencyName } from "./proficiency.js";

const catalogRoot = document.querySelector("[data-catalog]");
const catalogGrid = document.getElementById("catalog-grid");
const sortButtons = document.querySelectorAll("[data-sort]");
let items = [];
let slideshowTimers = [];

sortButtons.forEach(button => {
    button.addEventListener("click", () => {
        sortButtons.forEach(item => item.classList.toggle("is-selected", item === button));
        renderCatalog(button.dataset.sort);
    });

});

export async function loadItems(defaultSort, filename) {
    const json = await loadJSON(filename);
    items = (json.item || json.items || []).filter(item => !item.hidden);
    renderCatalog(defaultSort);
}

function renderCatalog(sortMode) {
    slideshowTimers.forEach(timer => window.clearInterval(timer));
    slideshowTimers = [];
    catalogGrid.innerHTML = "";
    catalogRoot.classList.toggle("is-timeline", sortMode === "timeline");

    if (sortMode === "timeline") {
        renderTimeline();
        return;
    }

    groupItems(sortMode).forEach(group => {
        const categorySection = document.createElement("section");
        categorySection.className = "category";

        const categoryHeading = document.createElement("h2");
        categoryHeading.innerText = group.label;
        categorySection.appendChild(categoryHeading);

        const tileMatrix = document.createElement("div");
        tileMatrix.className = "tile-matrix";
        group.items.forEach(item => tileMatrix.appendChild(createCatalogTile(item)));
        categorySection.appendChild(tileMatrix);
        catalogGrid.appendChild(categorySection);
    });

    updateMatrixRows();
}

function updateMatrixRows() {
    if (window.matchMedia("(max-width: 700px)").matches) {
        document.querySelectorAll(".tile-matrix").forEach(matrix => {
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

    const catalogGridRect = catalogGrid?.getBoundingClientRect();

    document.querySelectorAll(".tile-matrix").forEach(matrix => {
        const unit = Math.min(48, Math.max(32, window.innerWidth * 0.05));
        const tileHeight = unit * 2 + 4;
        const gap = parseFloat(getComputedStyle(matrix).gap) || 0;
        const matrixRect = matrix.getBoundingClientRect();
        const availableHeight = catalogGridRect
            ? Math.max(120, catalogGridRect.bottom - matrixRect.top)
            : matrix.clientHeight;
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

const matrixResizeObserver = new ResizeObserver(() => {
    window.requestAnimationFrame(updateMatrixRows);
});
matrixResizeObserver.observe(document.querySelector("main"));
window.addEventListener("resize", updateMatrixRows);

function groupItems(sortMode) {
    if (sortMode === "category") {
        const categories = new Map();
        [...items]
            .sort((a, b) => itemCategory(a).localeCompare(itemCategory(b)) || itemDate(b) - itemDate(a))
            .forEach(item => {
                const category = itemCategory(item);
                if (!categories.has(category)) {
                    categories.set(category, []);
                }
                categories.get(category).push(item);
            });
        return [...categories].map(([label, items]) => ({ label, items }));
    }
    if (sortMode === "proficiency") {
        const proficiencies = new Map();
        [...items]
            .sort((a, b) => Number(b.proficiency || 0) - Number(a.proficiency || 0) || itemDate(b) - itemDate(a))
            .forEach(item => {
                const proficiency = itemProficiency(item);
                if (!proficiencies.has(proficiency)) {
                    proficiencies.set(proficiency, []);
                }
                proficiencies.get(proficiency).push(item);
            });
        return [...proficiencies].map(([label, items]) => ({ label, items }));
    }

    const sorted = [...items].sort((a, b) => {
        const difference = itemDate(b) - itemDate(a);
        return sortMode === "date-asc" ? -difference : difference;
    });
    const years = new Map();

    sorted.forEach(item => {
        const year = item.date?.[0]?.year || "Other";
        if (!years.has(year)) {
            years.set(year, []);
        }
        years.get(year).push(item);
    });

    return [...years].map(([label, items]) => ({ label, items }));
}

function itemDate(item) {
    const date = item.date?.[0] || {};
    return Date.UTC(date.year, (date.month || 1) - 1, date.day || 1);
}

function renderTimeline() {
    const datedItems = items.map(item => ({
        item,
        ...getRoadmapDateRange(item)
    }));
    const currentMonth = getMonthIndex(new Date().getFullYear(), new Date().getMonth() + 1);
    const newestMonth = datedItems.length
        ? Math.max(...datedItems.map(entry => entry.endMonth))
        : currentMonth;
    const oldestMonth = datedItems.length
        ? Math.min(...datedItems.map(entry => entry.startMonth))
        : currentMonth;
    const monthCount = newestMonth - oldestMonth + 1;
    const months = Array.from({ length: monthCount }, (_, index) => newestMonth - index);

    const viewport = document.createElement("div");
    viewport.className = "roadmap-viewport";
    viewport.tabIndex = 0;
    viewport.setAttribute("role", "region");
    viewport.setAttribute("aria-label", "Catalog timeline. Scroll horizontally to explore dates.");

    const timeline = document.createElement("div");
    timeline.className = "roadmap";

    const axis = document.createElement("div");
    axis.className = "roadmap-axis";
    axis.appendChild(createYearRow(months));

    const monthRow = document.createElement("div");
    monthRow.className = "roadmap-month-row";
    monthRow.style.gridTemplateColumns = `repeat(${monthCount}, var(--roadmap-month-width))`;
    months.forEach(month => {
        const label = document.createElement("span");
        label.className = "roadmap-month";
        label.textContent = monthName(month);
        label.setAttribute("aria-label", formatMonth(month));
        monthRow.appendChild(label);
    });
    axis.appendChild(monthRow);
    timeline.appendChild(axis);

    const track = document.createElement("div");
    track.className = "roadmap-track";
    track.style.gridTemplateColumns = `repeat(${monthCount}, var(--roadmap-month-width))`;
    track.style.backgroundSize = "var(--roadmap-month-width) 100%";

    const sortedItems = datedItems
        .sort((a, b) => b.endMonth - a.endMonth || b.startMonth - a.startMonth);
    sortedItems.forEach((entry, rowIndex) => {
        const bar = createRoadmapBar(entry.item, entry.startMonth, entry.endMonth);
        const newestIndex = newestMonth - entry.endMonth;
        const oldestIndex = newestMonth - entry.startMonth;
        bar.style.gridColumn = `${newestIndex + 1} / ${oldestIndex + 2}`;
        bar.style.gridRow = String(rowIndex + 1);
        track.appendChild(bar);
    });

    if (!sortedItems.length) {
        const emptyState = document.createElement("p");
        emptyState.className = "roadmap-empty";
        emptyState.textContent = "There are no catalog items to show.";
        track.appendChild(emptyState);
    }

    timeline.appendChild(track);
    viewport.appendChild(timeline);
    catalogGrid.appendChild(viewport);
}

function getRoadmapDateRange(item) {
    const date = Array.isArray(item.date) ? item.date[0] : item.date || {};
    const year = Number(date.year);
    const month = Number(date.month);
    const startMonth = Number.isInteger(year) && month >= 1 && month <= 12
        ? getMonthIndex(year, month)
        : getMonthIndex(new Date().getFullYear(), new Date().getMonth() + 1);
    const endMonth = getProgressMonth(date.progress, startMonth);
    return {
        startMonth: Math.min(startMonth, endMonth),
        endMonth: Math.max(startMonth, endMonth)
    };
}

function getProgressMonth(progress, startMonth) {
    if (typeof progress !== "string" || !progress.trim()) {
        return startMonth;
    }

    const normalized = progress.trim();
    if (/^present$/i.test(normalized)) {
        return getMonthIndex(new Date().getFullYear(), new Date().getMonth() + 1);
    }

    const withoutStatus = normalized.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (!withoutStatus) {
        return startMonth;
    }

    if (/^\d{4}$/.test(withoutStatus)) {
        return getMonthIndex(Number(withoutStatus), 12);
    }

    const parsedDate = Date.parse(withoutStatus);
    if (Number.isNaN(parsedDate)) {
        return startMonth;
    }
    const date = new Date(parsedDate);
    return getMonthIndex(date.getFullYear(), date.getMonth() + 1);
}

function getMonthIndex(year, month) {
    return year * 12 + month - 1;
}

function monthName(monthIndex) {
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12;
    return new Date(year, month, 1).toLocaleString(undefined, { month: "short" });
}

function formatMonth(monthIndex) {
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12;
    return new Date(year, month, 1).toLocaleString(undefined, {
        month: "short",
        year: "numeric"
    });
}

function createYearRow(months) {
    const yearRow = document.createElement("div");
    yearRow.className = "roadmap-year-row";
    yearRow.style.gridTemplateColumns = `repeat(${months.length}, var(--roadmap-month-width))`;

    let index = 0;
    while (index < months.length) {
        const year = Math.floor(months[index] / 12);
        let span = 1;
        while (index + span < months.length && Math.floor(months[index + span] / 12) === year) {
            span += 1;
        }

        const label = document.createElement("span");
        label.className = "roadmap-year";
        label.textContent = String(year);
        label.style.gridColumn = `${index + 1} / span ${span}`;
        yearRow.appendChild(label);
        index += span;
    }
    return yearRow;
}

function createRoadmapBar(item, startMonth, endMonth) {
    const bar = document.createElement("a");
    bar.className = "roadmap-bar";
    bar.href = catalogRoot.dataset.catalogLink
        .replace("{id}", encodeURIComponent(item.id));
    bar.setAttribute("aria-label", `Open ${item.title || "catalog item"}`);
    if (item.color && CSS.supports("color", item.color)) {
        bar.style.backgroundColor = item.color;
    }

    const images = getRoadmapImages(item);
    if (images.length) {
        const imageViewport = document.createElement("span");
        imageViewport.className = "roadmap-image-viewport";
        imageViewport.appendChild(createRoadmapImage(images[0]));
        bar.appendChild(imageViewport);
        if (images.length > 1) {
            startRoadmapSlideshow(imageViewport, images);
        }
    }

    const content = document.createElement("span");
    content.className = "roadmap-content";

    const type = item.type || item.category;
    if (type) {
        const typeLabel = document.createElement("span");
        typeLabel.className = "roadmap-type";
        typeLabel.textContent = type;
        content.appendChild(typeLabel);
    }

    const title = document.createElement("span");
    title.className = "roadmap-title";
    title.textContent = item.title || "Untitled";
    content.appendChild(title);

    const description = getRoadmapDescription(item);
    if (description) {
        const summary = document.createElement("span");
        summary.className = "roadmap-description";
        summary.textContent = description;
        content.appendChild(summary);
    }

    const dateLabel = document.createElement("span");
    dateLabel.className = "roadmap-date";
    dateLabel.textContent = startMonth === endMonth
        ? formatMonth(startMonth)
        : `${formatMonth(startMonth)} - ${formatMonth(endMonth)}`;
    content.appendChild(dateLabel);
    bar.appendChild(content);

    const descriptionLines = description
        ? Math.min(3, Math.max(1, Math.ceil(description.length / 90)))
        : 0;
    bar.style.setProperty("--roadmap-bar-height", `${84 + descriptionLines * 18}px`);
    return bar;
}

function getRoadmapDescription(item) {
    const description = Array.isArray(item.description)
        ? item.description
        : [item.description];
    return description
        .filter(value => typeof value === "string" && value.trim())
        .map(value =>
            new DOMParser().parseFromString(value, "text/html").body.textContent || ""
        )
        .join(" ")
        .trim();
}

function getRoadmapImages(item) {
    const data = Array.isArray(item.images)
        ? item.images
        : item.images
            ? [item.images]
            : [];
    const images = data
        .map(image => typeof image === "string" ? { src: image } : image)
        .filter(image => image?.src);

    if (!images.length && item.image) {
        const dataFile = new URL(catalogRoot.dataset.catalogData, document.baseURI);
        const imageUrl = new URL(item.image, dataFile).href;
        return [{ src: imageUrl }];
    }
    return images;
}

function createRoadmapImage(imageData) {
    const image = document.createElement("img");
    image.className = "tile-thumbnail current";
    image.src = new URL(imageData.src, document.baseURI).href;
    image.alt = imageData.alt || "";
    return image;
}

function startRoadmapSlideshow(imageViewport, images) {
    let imageIndex = 0;
    const slideshowTimer = window.setInterval(() => {
        const currentImage = imageViewport.querySelector(".tile-thumbnail.current");
        imageIndex = (imageIndex + 1) % images.length;
        const nextImage = createRoadmapImage(images[imageIndex]);
        nextImage.classList.add("next");
        imageViewport.appendChild(nextImage);
        window.requestAnimationFrame(() => nextImage.classList.add("is-covering"));
        window.setTimeout(() => {
            currentImage?.remove();
            nextImage.classList.remove("next", "is-covering");
            nextImage.classList.add("current");
        }, 760);
    }, 4200);
    slideshowTimers.push(slideshowTimer);
}

function itemCategory(item) {
    return item.category || "Other";
}

function itemProficiency(item) {
    return getProficiencyName(item.proficiency || 0);
}

function createCatalogTile(item) {
    const catalogTile = document.createElement("div");
    catalogTile.className = "tile item-tile catalog-tile wide";
    const unit = Math.min(48, Math.max(32, window.innerWidth * 0.05));
    const tileHeight = unit * 2 + 4;
    catalogTile.style.height = `${tileHeight}px`;
    catalogTile.style.width = `${unit * 4 + 12}px`;
    catalogTile.style.alignSelf = "start";
    catalogTile.setAttribute("role", "link");
    catalogTile.setAttribute("tabindex", "0");
    catalogTile.setAttribute("aria-label", `Open ${item.title}`);
    catalogTile.style.backgroundColor = item.color || "#00a3ee";

    const openProject = () => {
        window.location.href = catalogRoot.dataset.catalogLink
            .replace("{id}", encodeURIComponent(item.id));
    };
    catalogTile.addEventListener("click", openProject);
    catalogTile.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openProject();
        }
    });

    const images = item.images || [];
    const imageViewport = document.createElement("div");
    imageViewport.className = "tile-image-viewport";
    if (images.length) {
        catalogTile.classList.add("has-thumbnail");
        imageViewport.appendChild(createImage(images[0]));
        catalogTile.appendChild(imageViewport);
    }

    const tileInfo = document.createElement("div");
    tileInfo.className = "tile-info";

    const itemTitle = document.createElement("p");
    itemTitle.className = "title";
    itemTitle.innerText = item.title;
    tileInfo.appendChild(itemTitle);
    catalogTile.appendChild(tileInfo);

    if (images.length > 1) {
        const slideshowTimer = window.setInterval(() => {
            const currentImage = imageViewport.querySelector(".tile-thumbnail.current");
            const nextIndex = (Number(imageViewport.dataset.index || 0) + 1) % images.length;
            const nextImage = createImage(images[nextIndex]);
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
        slideshowTimers.push(slideshowTimer);
    }

    return catalogTile;

    function createImage(imageData) {
        const image = document.createElement("img");
        image.className = "tile-thumbnail current";
        image.src = imageData.src;
        image.alt = imageData.alt || "";
        return image;
    }
}
