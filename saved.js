let data = {};
let searchTerm = "";
let sortMode = "az";
let selected = {};
let collectionTarget = [];
let collections = {};
let currentView = "domains";
let importFileData = null;
let settings = {
    version: 2
};
const duplicateColours = ["rgba(255,80,100,0.18)", "rgba(255,150,60,0.18)", "rgba(255,210,70,0.18)", "rgba(100,200,255,0.18)", "rgba(150,120,255,0.18)", "rgba(100,220,160,0.18)", "rgba(255,100,200,0.18)"];
async function loadData() {
    const result = await chrome.storage.local.get(["savedTabs", "collections", "settings"]);
    data = result.savedTabs || {};
    collections = result.collections || {};
    settings = result.settings || {
        version: 2
    };
    render();
}
async function saveData() {
    await chrome.storage.local.set({
        savedTabs: data,
        collections,
        settings
    });
}
chrome.storage.onChanged.addListener(changes => {
    let changed = false;
    if (changes.savedTabs) {
        data = changes.savedTabs.newValue || {};
        selected = {};
        changed = true;
    }
    if (changes.collections) {
        collections = changes.collections.newValue || {};
        changed = true;
    }
    if (changes.settings) {
        settings = changes.settings.newValue || {
            version: 2
        };
        changed = true;
    }
    if (changed) render();
});

function isSelected(group, url) {
    return selected[group]?.[url] === true;
}

function setSelected(group, url, value) {
    if (!selected[group]) selected[group] = {};
    selected[group][url] = value;
    updateSelectionCount();
}

function clearSelection() {
    selected = {};
    updateSelectionCount();
}

function getSelectedCount() {
    return Object.values(selected).reduce(
        (total, group) => total + Object.values(group).filter(Boolean).length, 0);
}

function getSelectedTabs() {
    const tabs = [];
    Object.entries(selected).forEach(([domain, urls]) => {
        if (!data[domain]) return;
        Object.entries(urls).forEach(([url, isSelected]) => {
            if (!isSelected) return;
            const tab = data[domain].find(item => item.url === url);
            if (tab) tabs.push(tab);
        });
    });
    return tabs;
}

function updateSelectionCount() {
    const element = document.getElementById("selectionCount");
    if (element) element.textContent = `${getSelectedCount()} selected`;
}

function updateDomainCheckbox(domain, checkbox) {
    const tabs = data[domain] || [];
    const selectedCount = tabs.filter(tab => isSelected(domain, tab.url)).length;
    checkbox.checked = tabs.length > 0 && selectedCount === tabs.length;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < tabs.length;
}

function updateSelectAllCheckbox() {
    const checkbox = document.getElementById("selectAll");
    if (!checkbox) return;
    const allTabs = Object.values(data).flat();
    const selectedCount = allTabs.filter(tab => Object.values(selected).some(group => group[tab.url])).length;
    checkbox.checked = allTabs.length > 0 && selectedCount === allTabs.length;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < allTabs.length;
}

function matchesSearch(domain, tab) {
    if (!searchTerm) return true;
    const term = searchTerm;
    return (domain.toLowerCase().includes(term) || (tab.title || "").toLowerCase().includes(term) || tab.url.toLowerCase().includes(term));
}

function sortItems(items) {
    if (sortMode === "az") {
        items.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url));
    } else if (sortMode === "newest") {
        items.sort(
            (a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    }
}

function createButton(text) {
    const button = document.createElement("button");
    button.textContent = text;
    return button;
}

function getHostname(urlString) {
    try {
        return new URL(urlString).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
        return "";
    }
}

function getDisplayTitle(tab) {
    try {
        const url = new URL(tab.url);
        const hostname = url.hostname.replace(/^www\./, "").toLowerCase();
        if (hostname === "facebook.com" || hostname === "instagram.com") {
            const username = url.pathname.split("/").filter(Boolean)[0];
            if (username) {
                const siteName = hostname === "facebook.com" ? "Facebook" : "Instagram";
                return `${siteName} (${username})`;
            }
        }
    } catch {}
    return tab.title || tab.url;
}

function createTabEntry(domain, tab) {
    const li = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "tabCheckbox";
    checkbox.checked = isSelected(domain, tab.url);
    checkbox.addEventListener("change", () => {
        setSelected(domain, tab.url, checkbox.checked);
        const domainCheckbox = document.querySelector(`[data-domain="${CSS.escape(domain)}"]`);
        if (domainCheckbox) updateDomainCheckbox(domain, domainCheckbox);
        updateSelectAllCheckbox();
    });
    const link = document.createElement("a");
    link.href = tab.url;
    link.target = "_blank";
    link.textContent = getDisplayTitle(tab);
    const remove = createButton("Remove");
    remove.addEventListener("click", async () => {
        data[domain] = data[domain].filter(item => item.url !== tab.url);
        if (data[domain].length === 0) delete data[domain];
        if (selected[domain]) delete selected[domain][tab.url];
        await saveData();
        render();
    });
    li.appendChild(checkbox);
    li.appendChild(link);
    li.appendChild(remove);
    return li;
}

function createDomainSection(domain, tabs) {
    const details = document.createElement("details");
    if (searchTerm) details.open = true;
    const summary = document.createElement("summary");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "domainCheckbox";
    checkbox.dataset.domain = domain;
    updateDomainCheckbox(domain, checkbox);
    checkbox.addEventListener("change",
        () => {
            tabs.forEach(tab => setSelected(domain, tab.url, checkbox.checked));
            details.querySelectorAll(".tabCheckbox").forEach(child => {
                child.checked = checkbox.checked;
            });
            updateSelectAllCheckbox();
        });
    summary.appendChild(checkbox);
    const domainText = document.createElement("span");
    domainText.textContent = `${domain} (${tabs.length})`;
    domainText.style.flex = "1";
    domainText.style.overflow = "hidden";
    domainText.style.textOverflow = "ellipsis";
    domainText.style.whiteSpace = "nowrap";
    summary.appendChild(domainText);
    const removeDomain = createButton("Remove Domain");
    removeDomain.addEventListener("click", async event => {
        event.preventDefault();
        if (!confirm(`Remove ${domain} and all saved links?`)) return;
        delete data[domain];
        delete selected[domain];
        await saveData();
        render();
    });
    summary.appendChild(removeDomain);
    const ul = document.createElement("ul");
    tabs.forEach(tab => ul.appendChild(createTabEntry(domain, tab)));
    details.appendChild(summary);
    details.appendChild(ul);
    return details;
}

function getCollapseKey(details) {
    const summary = details.querySelector("summary");
    if (!summary) return null;
    const checkbox = summary.querySelector("input[type='checkbox']");
    return (checkbox?.dataset.domain || checkbox?.dataset.collection || summary.textContent.trim());
}

function getCollapseState() {
    const state = {};
    document.querySelectorAll("#tabs details").forEach(details => {
        const key = getCollapseKey(details);
        if (key !== null) state[key] = details.open;
    });
    return state;
}

function restoreCollapseState(state) {
    document.querySelectorAll("#tabs details").forEach(details => {
        const key = getCollapseKey(details);
        if (key !== null && Object.prototype.hasOwnProperty.call(state, key)) {
            details.open = state[key];
        }
    });
}

function normalizeDuplicateURL(urlString) {
    try {
        const url = new URL(urlString);
        url.hostname = url.hostname.replace(/^www\./, "");
        url.hash = "";
        ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(param => url.searchParams.delete(param));
        return url.toString().replace(/\/$/, "");
    } catch {
        return urlString;
    }
}

function getDuplicateGroups() {
    const urls = {};
    Object.values(data).flat().forEach(tab => {
        if (!tab.url) return;
        const normalized = normalizeDuplicateURL(tab.url);
        if (!urls[normalized]) urls[normalized] = 0;
        urls[normalized]++;
    });
    return Object.keys(urls).filter(url => urls[url] > 1);
}

function applyDuplicateColours() {
    const duplicateGroups = getDuplicateGroups();
    const colourMap = {};
    duplicateGroups.forEach(
        (url, index) => {
            colourMap[url] = duplicateColours[index % duplicateColours.length];
        });
    document.querySelectorAll("#tabs li").forEach(li => {
        const link = li.querySelector("a");
        if (!link) return;
        const normalized = normalizeDuplicateURL(link.href);
        if (colourMap[normalized]) {
            li.style.background = colourMap[normalized];
            li.dataset.duplicate = normalized;
        } else {
            li.style.background = "";
            delete li.dataset.duplicate;
        }
    });
}

function render() {
    const collapseState = getCollapseState();
    const box = document.getElementById("tabs");
    box.innerHTML = "";
    if (currentView === "collections") {
        renderCollections();
        restoreCollapseState(collapseState);
        return;
    }
    let domains = Object.keys(data);
    if (sortMode === "az") {
        domains.sort();
    } else if (sortMode === "newest") {
        domains.sort((a, b) => {
            const newestA = Math.max(...data[a].map(tab => tab.savedAt || 0));
            const newestB = Math.max(...data[b].map(tab => tab.savedAt || 0));
            return newestB - newestA;
        });
    }
    const singleTabs = [];
    domains.forEach(domain => {
        const tabs = data[domain].filter(tab => matchesSearch(domain, tab));
        if (tabs.length === 0) return;
        sortItems(tabs);
        if (data[domain].length > 1) {
            box.appendChild(createDomainSection(domain, tabs));
        } else {
            singleTabs.push({
                domain,
                tab: tabs[0]
            });
        }
    });
    if (singleTabs.length > 0) {
        const details = document.createElement("details");
        if (searchTerm) details.open = true;
        const summary = document.createElement("summary");
        summary.textContent = `Other Saved URLs (${singleTabs.length})`;
        details.appendChild(summary);
        const ul = document.createElement("ul");
        singleTabs.forEach(
            ({
                domain,
                tab
            }) => {
                ul.appendChild(createTabEntry(domain, tab));
            });
        details.appendChild(ul);
        box.appendChild(details);
    }
    updateSelectionCount();
    updateSelectAllCheckbox();
    restoreCollapseState(collapseState);
    applyDuplicateColours();
}

function renderCollections() {
    const box = document.getElementById("tabs");
    box.innerHTML = "";
    Object.keys(collections).sort().forEach(name => {
        const items = collections[name];
        const details = document.createElement("details");
        if (searchTerm) details.open = true;
        const summary = document.createElement("summary");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "domainCheckbox";
        checkbox.dataset.collection = name;
        const selectedCount = items.filter(item => isSelected(name, item.url)).length;
        checkbox.checked = items.length > 0 && selectedCount === items.length;
        checkbox.indeterminate = selectedCount > 0 && selectedCount < items.length;
        checkbox.addEventListener("change",
            () => {
                items.forEach(item => setSelected(name, item.url, checkbox.checked));
                details.querySelectorAll(".tabCheckbox").forEach(child => {
                    child.checked = checkbox.checked;
                });
                updateSelectionCount();
            });
        summary.appendChild(checkbox);
        const title = document.createElement("span");
        title.textContent = `${name} (${items.length})`;
        title.style.flex = "1";
        title.style.overflow = "hidden";
        title.style.textOverflow = "ellipsis";
        title.style.whiteSpace = "nowrap";
        summary.appendChild(title);
        const removeCollection = createButton("Remove Collection");
        removeCollection.addEventListener("click", async event => {
            event.preventDefault();
            if (!confirm(`Remove collection "${name}"?`)) return;
            delete collections[name];
            delete selected[name];
            await saveData();
            render();
        });
        summary.appendChild(removeCollection);
        details.appendChild(summary);
        const ul = document.createElement("ul");
        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "collectionItem";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "tabCheckbox";
            checkbox.checked = isSelected(name, item.url);
            checkbox.addEventListener("change",
                () => {
                    setSelected(name, item.url, checkbox.checked);
                });
            const link = document.createElement("a");
            link.href = item.url;
            link.target = "_blank";
            link.textContent = getDisplayTitle(item);
            const remove = createButton("Remove");
            remove.addEventListener("click", async () => {
                collections[name] = collections[name].filter(x => x.url !== item.url);
                if (collections[name].length === 0) {
                    delete collections[name];
                }
                await saveData();
                render();
            });
            li.appendChild(checkbox);
            li.appendChild(link);
            li.appendChild(remove);
            ul.appendChild(li);
        });
        details.appendChild(ul);
        box.appendChild(details);
    });
    updateSelectionCount();
}
document.getElementById("search").addEventListener("input", event => {
    searchTerm = event.target.value.toLowerCase();
    render();
});
document.getElementById("sort").addEventListener("change", event => {
    sortMode = event.target.value;
    render();
});
document.getElementById("domainsView").addEventListener("click",
    () => {
        currentView = "domains";
        render();
    });
document.getElementById("collectionsView").addEventListener("click",
    () => {
        currentView = "collections";
        render();
    });
document.getElementById("selectAll").addEventListener("change", event => {
    const checked = event.target.checked;
    Object.keys(data).forEach(domain => {
        if (!selected[domain]) selected[domain] = {};
        data[domain].forEach(tab => {
            selected[domain][tab.url] = checked;
        });
    });
    render();
});
document.getElementById("copySelected").addEventListener("click", async () => {
    const urls = [];
    Object.values(selected).forEach(group => {
        Object.entries(group).forEach(
            ([url, isSelected]) => {
                if (isSelected) urls.push(url);
            });
    });
    await navigator.clipboard.writeText(urls.join("\n"));
});
document.getElementById("deleteSelected").addEventListener("click", async () => {
    if (!confirm("Delete selected URLs?")) return;
    Object.keys(selected).forEach(domain => {
        if (!data[domain]) return;
        data[domain] = data[domain].filter(tab => !selected[domain]?.[
            tab.url
        ]);
        if (data[domain].length === 0) delete data[domain];
    });
    clearSelection();
    await saveData();
    render();
});
document.getElementById("addToCollection").addEventListener("click",
    () => {
        collectionTarget = getSelectedTabs();
        if (collectionTarget.length === 0) {
            alert("No URLs selected.");
            return;
        }
        document.getElementById("collectionCount").textContent = collectionTarget.length;
        document.getElementById("collectionModal").style.display = "flex";
    });
document.getElementById("cancelCollection").addEventListener("click",
    () => {
        collectionTarget = [];
        document.getElementById("collectionModal").style.display = "none";
    });
document.getElementById("saveCollection").addEventListener("click", async () => {
    const name = document.getElementById("collectionName").value.trim();
    if (!name) {
        alert("Enter a collection name.");
        return;
    }
    if (!collections[name]) collections[name] = [];
    collectionTarget.forEach(tab => {
        const exists = collections[name].some(item => item.url === tab.url);
        if (!exists) {
            collections[name].push({
                title: tab.title,
                url: tab.url,
                domain: getHostname(tab.url),
                added: new Date().toISOString()
            });
        }
    });
    await saveData();
    document.getElementById("collectionModal").style.display = "none";
    document.getElementById("collectionName").value = "";
    collectionTarget = [];
    render();
});
document.getElementById("exportBackup").addEventListener("click",
    () => {
        const choice = prompt(`Export format:

json
xml
txt`, "json");
        if (choice === "json") exportJSON();
        if (choice === "xml") exportXML();
        if (choice === "txt") exportTXT();
    });
document.getElementById("importBackup").addEventListener("click",
    () => {
        document.getElementById("backupFile").click();
    });
document.getElementById("backupFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    importFileData = await file.text();
    document.getElementById("backupModal").style.display = "flex";
    document.getElementById("backupInfo").textContent = `Selected: ${file.name}`;
});
document.getElementById("cancelImport").addEventListener("click",
    () => {
        importFileData = null;
        document.getElementById("backupModal").style.display = "none";
    });
document.getElementById("confirmImport").addEventListener("click", async () => {
    if (!importFileData) return;
    const imported = parseBackup(importFileData);
    if (!imported) {
        alert("Invalid backup file.");
        return;
    }
    const mode = document.querySelector("input[name='importMode']:checked").value;
    if (mode === "replace") {
        if (document.getElementById("createBackupBeforeImport").checked) {
            exportJSON();
        }
        data = imported.savedTabs || {};
        collections = imported.collections || {};
        settings = imported.settings || {
            version: 2
        };
        selected = {};
    } else {
        mergeTabs(imported.savedTabs || {});
        mergeCollections(imported.collections || {});
        if (imported.settings) settings = {
            ...settings,
            ...imported.settings
        };
    }
    await saveData();
    document.getElementById("backupModal").style.display = "none";
    importFileData = null;
    render();
});

function createBackupObject() {
    return {
        version: 2,
        created: new Date().toISOString(),
        savedTabs: data,
        collections,
        settings
    };
}

function downloadFile(filename, content, type) {
    const blob = new Blob(
        [content], {
            type
        });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

function exportJSON() {
    const backup = JSON.stringify(createBackupObject(), null, 4);
    downloadFile("saved_tabs_backup.json", backup, "application/json");
}

function escapeXML(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function exportXML() {
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<savedTabs>\n`;
    Object.keys(data).forEach(domain => {
        xml += `    <domain name="${escapeXML(domain)}">\n`;
        data[domain].forEach(tab => {
            xml += `        <tab>\n` + `            <title>${escapeXML(
					tab.title || ""
				)}</title>\n` + `            <url>${escapeXML(
					tab.url
				)}</url>\n` + `            <savedAt>${
					tab.savedAt || 0
				}</savedAt>\n` + `        </tab>\n`;
        });
        xml += "    </domain>\n";
    });
    xml += "</savedTabs>";
    downloadFile("saved_tabs_backup.xml", xml, "application/xml");
}

function exportTXT() {
    let output = "";
    Object.keys(data).forEach(domain => {
        output += `${domain}\n`;
        data[domain].forEach(tab => {
            output += `${tab.url}\n`;
        });
        output += "\n";
    });
    downloadFile("saved_tabs_backup.txt", output, "text/plain");
}

function parseBackup(text) {
    try {
        const obj = JSON.parse(text);
        if (obj && typeof obj === "object" && obj.savedTabs) {
            return obj;
        }
    } catch {}
    return null;
}

function mergeTabs(imported) {
    Object.entries(imported).forEach(
        ([domain, tabs]) => {
            if (!data[domain]) data[domain] = [];
            tabs.forEach(tab => {
                const exists = data[domain].some(saved => saved.url === tab.url);
                if (!exists) data[domain].push(tab);
            });
        });
}

function mergeCollections(imported) {
    Object.entries(imported).forEach(
        ([name, items]) => {
            if (!collections[name]) collections[name] = [];
            items.forEach(item => {
                const exists = collections[name].some(existing => existing.url === item.url);
                if (!exists) collections[name].push(item);
            });
        });
}
loadData();