const searchField = document.getElementById("search-field");
const clearButton = document.getElementById("search-clear");
const resultsContainer = document.getElementById("results-container");
const searchStatus = document.getElementById("search-status");

const searchSources = [
    {
        label: "Projects",
        path: "../json/projects.json",
        link: "apps/projects/project.html?id={id}"
    },
    {
        label: "Certificates",
        path: "apps/certificates/certificates.json",
        link: "apps/certificates/certificate.html?id={id}"
    },
    {
        label: "Education",
        path: "apps/educational-attainment/education.json",
        link: "apps/educational-attainment/education.html?id={id}"
    },
    {
        label: "Events",
        path: "apps/events/events.json",
        link: "apps/events/event.html?id={id}"
    },
    {
        label: "Skills",
        path: "apps/skills/skills.json",
        link: "apps/skills/skill.html?id={id}"
    }
];

const excludedSearchKeys = new Set(["color", "hidden", "image", "images", "src"]);
let collections = [];
let sourceFailures = [];

function toPlainText(value) {
    const parsed = new DOMParser().parseFromString(String(value), "text/html");
    return parsed.body.textContent || "";
}

function collectSearchText(value, key = "") {
    if (value === null || value === undefined || excludedSearchKeys.has(key)) {
        return [];
    }
    if (Array.isArray(value)) {
        return value.flatMap(item => collectSearchText(item));
    }
    if (typeof value === "object") {
        return Object.entries(value).flatMap(([childKey, childValue]) =>
            collectSearchText(childValue, childKey)
        );
    }
    if (typeof value === "string" || typeof value === "number") {
        return [toPlainText(value)];
    }
    return [];
}

function getDescription(item) {
    const descriptions = Array.isArray(item.description)
        ? item.description
        : [item.description];
    return descriptions
        .filter(value => typeof value === "string" && value.trim())
        .map(toPlainText)
        .join(" ");
}

function createResult(item, source) {
    const link = document.createElement("a");
    link.className = "search-result";
    link.href = source.link.replace("{id}", encodeURIComponent(item.id ?? ""));

    const category = document.createElement("span");
    category.className = "search-result-category";
    category.textContent = item.category || item.type || source.label;

    const title = document.createElement("h3");
    title.textContent = item.title || item.name || "Untitled";

    const description = getDescription(item);
    if (description) {
        const summary = document.createElement("p");
        summary.className = "search-result-summary";
        summary.textContent = description;
        link.append(category, title, summary);
    } else {
        link.append(category, title);
    }
    return link;
}

function renderResults(query) {
    resultsContainer.replaceChildren();
    clearButton.hidden = !query;

    if (!query) {
        searchStatus.textContent = sourceFailures.length
            ? `Search projects, skills, certificates, education, and events. Some data could not be loaded: ${sourceFailures.join(", ")}.`
            : "Search projects, skills, certificates, education, and events.";
        return;
    }

    const normalizedQuery = query.toLocaleLowerCase();
    let resultCount = 0;

    for (const collection of collections) {
        const matches = collection.items.filter(item =>
            collectSearchText(item).some(value =>
                value.toLocaleLowerCase().includes(normalizedQuery)
            )
        );
        if (!matches.length) continue;

        resultCount += matches.length;
        const section = document.createElement("section");
        section.className = "search-results-group";

        const heading = document.createElement("h2");
        heading.textContent = `${collection.source.label} (${matches.length})`;

        const list = document.createElement("div");
        list.className = "search-results-list";
        matches.forEach(item => list.appendChild(createResult(item, collection.source)));
        section.append(heading, list);
        resultsContainer.appendChild(section);
    }

    const resultMessage = resultCount
        ? `${resultCount} ${resultCount === 1 ? "result" : "results"} for “${query}”.`
        : `No results found for “${query}”.`;
    searchStatus.textContent = sourceFailures.length
        ? `${resultMessage} Some data could not be loaded: ${sourceFailures.join(", ")}.`
        : resultMessage;
}

function updateQuery(query) {
    const url = new URL(window.location.href);
    if (query) {
        url.searchParams.set("q", query);
    } else {
        url.searchParams.delete("q");
    }
    window.history.replaceState(null, "", url);
}

searchField.addEventListener("input", () => {
    const query = searchField.value.trim();
    updateQuery(query);
    renderResults(query);
});

document.querySelector(".search-form").addEventListener("submit", event => {
    event.preventDefault();
});

clearButton.addEventListener("click", () => {
    searchField.value = "";
    updateQuery("");
    renderResults("");
    searchField.focus();
});

async function loadCollections() {
    searchStatus.textContent = "Loading searchable content…";
    resultsContainer.replaceChildren();

    const loaded = await Promise.allSettled(searchSources.map(async source => {
        const response = await fetch(source.path);
        if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
        }
        const data = await response.json();
        const items = data.item || data.items;
        if (!Array.isArray(items)) {
            throw new Error("The JSON file does not contain an item list");
        }
        return { source, items: items.filter(item => !item.hidden) };
    }));

    collections = loaded
        .filter(result => result.status === "fulfilled")
        .map(result => result.value);

    sourceFailures = loaded
        .map((result, index) => result.status === "rejected" ? searchSources[index].label : null)
        .filter(Boolean);

    searchStatus.classList.toggle("is-error", sourceFailures.length > 0);
    if (sourceFailures.length && !collections.length) {
        searchStatus.textContent = `Search data could not be loaded: ${sourceFailures.join(", ")}. Refresh the page to try again.`;
        searchStatus.classList.add("is-error");
        return;
    }

    renderResults(searchField.value.trim());
}

searchField.value = new URLSearchParams(window.location.search).get("q") || "";
loadCollections().catch(error => {
    console.error("Unable to load search data.", error);
    searchStatus.textContent = "Search data could not be loaded. Refresh the page to try again.";
    searchStatus.classList.add("is-error");
});
