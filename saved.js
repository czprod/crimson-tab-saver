let data = {};
let searchTerm = "";
let sortMode = "az";
let selected = {
    domains: {},
    collections: {}
};
let collectionTarget = [];
let collections = {};
let currentView = "domains";
let importFileData = null;
let importFileName = "";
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
        selected.domains = {};
        changed = true;
    }
    if (changes.collections) {
        collections = changes.collections.newValue || {};
        selected.collections = {};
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
// --- Selection state -------------------------------------------------
function isSelected(namespace, group, url) {
    return selected[namespace]?.[group]?.[url] === true;
}

function setSelected(namespace, group, url, value) {
    if (!selected[namespace][group]) selected[namespace][group] = {};
    selected[namespace][group][url] = value;
    updateSelectionCount();
}

function clearSelectedEntry(namespace, group, url) {
    if (selected[namespace][group]) delete selected[namespace][group][url];
}

function clearSelection() {
    selected = {
        domains: {},
        collections: {}
    };
    updateSelectionCount();
}

function getSelectedCount() {
    return ["domains", "collections"].reduce(
        (total, namespace) => total + Object.values(selected[namespace]).reduce(
            (subtotal, group) => subtotal + Object.values(group).filter(Boolean).length, 0), 0);
}

function getSelectedTabs() {
    const tabs = [];
    Object.entries(selected.domains).forEach(([domain, urls]) => {
        const source = data[domain];
        if (!source) return;
        Object.entries(urls).forEach(([url, flag]) => {
            if (!flag) return;
            const tab = source.find(item => item.url === url);
            if (tab) tabs.push(tab);
        });
    });
    Object.entries(selected.collections).forEach(([name, urls]) => {
        const source = collections[name];
        if (!source) return;
        Object.entries(urls).forEach(([url, flag]) => {
            if (!flag) return;
            const item = source.find(entry => entry.url === url);
            if (item) tabs.push(item);
        });
    });
    return tabs;
}

function updateSelectionCount() {
    const element = document.getElementById("selectionCount");
    if (element) element.textContent = `${getSelectedCount()} selected`;
}

function updateDomainCheckbox(domain, checkbox, tabs) {
    const selectedCount = tabs.filter(tab => isSelected("domains", domain, tab.url)).length;
    checkbox.checked = tabs.length > 0 && selectedCount === tabs.length;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < tabs.length;
}

function updateSelectAllCheckbox() {
    const checkbox = document.getElementById("selectAll");
    if (!checkbox) return;
    const namespace = currentView === "collections" ? "collections" : "domains";
    const groupMap = currentView === "collections" ? collections : data;
    let total = 0;
    let selectedCount = 0;
    Object.entries(groupMap).forEach(([group, items]) => {
        items.forEach(item => {
            total++;
            if (isSelected(namespace, group, item.url)) selectedCount++;
        });
    });
    checkbox.checked = total > 0 && selectedCount === total;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < total;
}
// --- Rendering helpers -------------------------------------------------
function matchesSearch(domain, tab) {
    if (!searchTerm) return true;
    return (domain.toLowerCase().includes(searchTerm) || (tab.title || "").toLowerCase().includes(searchTerm) || tab.url.toLowerCase().includes(searchTerm));
}

function getTimestamp(item) {
    if (item.savedAt) return item.savedAt;
    if (item.added) return Date.parse(item.added) || 0;
    return 0;
}

function sortItems(items) {
    if (sortMode === "az") {
        items.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url));
    } else if (sortMode === "newest") {
        items.sort((a, b) => getTimestamp(b) - getTimestamp(a));
    }
}

function createButton(text) {
    const button = document.createElement("button");
    button.textContent = text;
    return button;
}

function styleGrowLabel(el) {
    el.style.flex = "1";
    el.style.overflow = "hidden";
    el.style.textOverflow = "ellipsis";
    el.style.whiteSpace = "nowrap";
    return el;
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
    checkbox.checked = isSelected("domains", domain, tab.url);
    checkbox.addEventListener("change", () => {
        setSelected("domains", domain, tab.url, checkbox.checked);
        const domainCheckbox = document.querySelector(`[data-domain="${CSS.escape(domain)}"]`);
        if (domainCheckbox) {
            const visibleTabs = data[domain].filter(tab => matchesSearch(domain, tab));
            updateDomainCheckbox(domain, domainCheckbox, visibleTabs);
        }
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
        clearSelectedEntry("domains", domain, tab.url);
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
    updateDomainCheckbox(domain, checkbox, tabs);
    checkbox.addEventListener("change", () => {
        tabs.forEach(tab => setSelected("domains", domain, tab.url, checkbox.checked));
        details.querySelectorAll(".tabCheckbox").forEach(child => {
            child.checked = checkbox.checked;
        });
        updateSelectAllCheckbox();
    });
    summary.appendChild(checkbox);
    const domainText = styleGrowLabel(document.createElement("span"));
    domainText.textContent = `${domain} (${tabs.length})`;
    summary.appendChild(domainText);
    const removeDomain = createButton("Remove Domain");
    removeDomain.addEventListener("click", async event => {
        event.preventDefault();
        if (!confirm(`Remove ${domain} and all saved links?`)) return;
        delete data[domain];
        delete selected.domains[domain];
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
    duplicateGroups.forEach((url, index) => {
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
        updateSelectAllCheckbox();
        return;
    }
    let domains = Object.keys(data);
    if (sortMode === "az") {
        domains.sort();
    } else if (sortMode === "newest") {
        domains.sort((a, b) => {
            const newestA = Math.max(...data[a].map(tab => getTimestamp(tab)));
            const newestB = Math.max(...data[b].map(tab => getTimestamp(tab)));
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
        if (sortMode === "az") {
            singleTabs.sort((a, b) => (a.tab.title || a.tab.url).localeCompare(b.tab.title || b.tab.url));
        } else if (sortMode === "newest") {
            singleTabs.sort(
                (a, b) => getTimestamp(b.tab) - getTimestamp(a.tab));
        }
        const details = document.createElement("details");
        if (searchTerm) details.open = true;
        const summary = document.createElement("summary");
        summary.textContent = `Other Saved URLs (${singleTabs.length})`;
        details.appendChild(summary);
        const ul = document.createElement("ul");
        singleTabs.forEach(({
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
        const items = collections[name].filter(item => matchesSearch(item.domain || "", item));
        if (items.length === 0) return;
        sortItems(items);
        const details = document.createElement("details");
        if (searchTerm) details.open = true;
        const summary = document.createElement("summary");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "domainCheckbox";
        checkbox.dataset.collection = name;
        const selectedCount = items.filter(item => isSelected("collections", name, item.url)).length;
        checkbox.checked = items.length > 0 && selectedCount === items.length;
        checkbox.indeterminate = selectedCount > 0 && selectedCount < items.length;
        checkbox.addEventListener("change", () => {
            items.forEach(item => setSelected("collections", name, item.url, checkbox.checked));
            details.querySelectorAll(".tabCheckbox").forEach(child => {
                child.checked = checkbox.checked;
            });
            updateSelectionCount();
            updateSelectAllCheckbox();
        });
        summary.appendChild(checkbox);
        const title = styleGrowLabel(document.createElement("span"));
        title.textContent = `${name} (${items.length})`;
        summary.appendChild(title);
        const removeCollection = createButton("Remove Collection");
        removeCollection.addEventListener("click", async event => {
            event.preventDefault();
            if (!confirm(`Remove collection "${name}"?`)) return;
            delete collections[name];
            delete selected.collections[name];
            await saveData();
            render();
        });
        summary.appendChild(removeCollection);
        details.appendChild(summary);
        const ul = document.createElement("ul");
        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "collectionItem";
            const itemCheckbox = document.createElement("input");
            itemCheckbox.type = "checkbox";
            itemCheckbox.className = "tabCheckbox";
            itemCheckbox.checked = isSelected("collections", name, item.url);
            itemCheckbox.addEventListener("change", () => {
                setSelected("collections", name, item.url, itemCheckbox.checked);
                const selectedCount = items.filter(item => isSelected("collections", name, item.url)).length;
                checkbox.checked = items.length > 0 && selectedCount === items.length;
                checkbox.indeterminate = selectedCount > 0 && selectedCount < items.length;
                updateSelectAllCheckbox();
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
                clearSelectedEntry("collections", name, item.url);
                await saveData();
                render();
            });
            li.appendChild(itemCheckbox);
            li.appendChild(link);
            li.appendChild(remove);
            ul.appendChild(li);
        });
        details.appendChild(ul);
        box.appendChild(details);
    });
    updateSelectionCount();
}
// --- Controls -------------------------------------------------
document.getElementById("search").addEventListener("input", event => {
    searchTerm = event.target.value.toLowerCase();
    render();
});
document.getElementById("sort").addEventListener("change", event => {
    sortMode = event.target.value;
    render();
});
document.getElementById("domainsView").addEventListener("click", () => {
    currentView = "domains";
    render();
});
document.getElementById("collectionsView").addEventListener("click", () => {
    currentView = "collections";
    render();
});
document.getElementById("selectAll").addEventListener("change", event => {
    const checked = event.target.checked;
    const namespace = currentView === "collections" ? "collections" : "domains";
    const groupMap = currentView === "collections" ? collections : data;
    Object.keys(groupMap).forEach(group => {
        if (!selected[namespace][group]) {
            selected[namespace][group] = {};
        }
        groupMap[group].forEach(item => {
            selected[namespace][group][item.url] = checked;
        });
    });
    render();
});
document.getElementById("copySelected").addEventListener("click", async () => {
    const urls = [];
    Object.values(selected.domains).forEach(group => {
        Object.entries(group).forEach(([url, flag]) => {
            if (flag) urls.push(url);
        });
    });
    Object.values(selected.collections).forEach(group => {
        Object.entries(group).forEach(([url, flag]) => {
            if (flag) urls.push(url);
        });
    });
    await navigator.clipboard.writeText(urls.join("\n"));
});
document.getElementById("deleteSelected").addEventListener("click", async () => {
    if (!confirm("Delete selected URLs?")) return;
    Object.keys(selected.domains).forEach(domain => {
        if (data[domain]) {
            data[domain] = data[domain].filter(tab => !selected.domains[domain]?.[tab.url]);
            if (data[domain].length === 0) {
                delete data[domain];
            }
        }
    });
    Object.keys(selected.collections).forEach(name => {
        if (collections[name]) {
            collections[name] = collections[name].filter(item => !selected.collections[name]?.[item.url]);
            if (collections[name].length === 0) {
                delete collections[name];
            }
        }
    });
    clearSelection();
    await saveData();
    render();
});
document.getElementById("addToCollection").addEventListener("click", () => {
    collectionTarget = getSelectedTabs();
    if (collectionTarget.length === 0) {
        alert("No URLs selected.");
        return;
    }
    document.getElementById("collectionCount").textContent = collectionTarget.length;
    document.getElementById("collectionModal").style.display = "flex";
});
document.getElementById("cancelCollection").addEventListener("click", () => {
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
document.getElementById("exportBackup").addEventListener("click", () => {
    const choice = prompt(`Export format:\n\njson\nxml\ntxt`, "json");
    if (choice === "json") exportJSON();
    if (choice === "xml") exportXML();
    if (choice === "txt") exportTXT();
});
document.getElementById("importBackup").addEventListener("click", () => {
    document.getElementById("backupFile").click();
});
document.getElementById("backupFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    importFileData = await file.text();
    importFileName = file.name;
    document.getElementById("backupModal").style.display = "flex";
    document.getElementById("backupInfo").textContent = `Selected: ${file.name}`;
});
document.getElementById("cancelImport").addEventListener("click", () => {
    importFileData = null;
    importFileName = "";
    document.getElementById("backupModal").style.display = "none";
});
document.getElementById("confirmImport").addEventListener("click", async () => {
    if (!importFileData) return;
    const imported = parseBackup(importFileData, importFileName);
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
        // XML/TXT backups only contain savedTabs. Do not wipe existing
        // collections/settings when importing those formats.
        if (imported.collections !== undefined) {
            collections = imported.collections;
        }
        if (imported.settings !== undefined) {
            settings = imported.settings;
        }
        clearSelection();
    } else {
        mergeTabs(imported.savedTabs || {});
        mergeCollections(imported.collections || {});
        if (imported.settings) {
            settings = {
                ...settings,
                ...imported.settings
            };
        }
    }
    await saveData();
    document.getElementById("backupModal").style.display = "none";
    importFileData = null;
    importFileName = "";
    render();
});
// --- Backup / restore -------------------------------------------------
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
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
            xml += `        <tab>\n`;
            xml += `            <title>${escapeXML(tab.title || "")}</title>\n`;
            xml += `            <url>${escapeXML(tab.url)}</url>\n`;
            xml += `            <savedAt>${tab.savedAt || 0}</savedAt>\n`;
            xml += `        </tab>\n`;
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

function parseJSONBackup(text) {
    try {
        const obj = JSON.parse(text);
        if (obj && typeof obj === "object" && obj.savedTabs) {
            return obj;
        }
    } catch {}
    return null;
}
// Mirrors the structure written by exportXML():
// <savedTabs><domain name=".."><tab><title>/<url>/<savedAt></tab>...</domain></savedTabs>.
// This format only carries savedTabs (no collections/settings), so the
// returned object intentionally omits those keys.
function parseXMLBackup(text) {
    let doc;
    try {
        doc = new DOMParser().parseFromString(text, "application/xml");
    } catch {
        return null;
    }
    if (doc.querySelector("parsererror")) return null;
    const root = doc.querySelector("savedTabs");
    if (!root) return null;
    const savedTabs = {};
    root.querySelectorAll("domain").forEach(domainEl => {
        const domainName = domainEl.getAttribute("name");
        if (!domainName) return;
        const tabs = [];
        domainEl.querySelectorAll("tab").forEach(tabEl => {
            const url = tabEl.querySelector("url")?.textContent.trim();
            if (!url) return;
            tabs.push({
                title: tabEl.querySelector("title")?.textContent || "",
                url,
                savedAt: Number(tabEl.querySelector("savedAt")?.textContent) || 0
            });
        });
        if (tabs.length > 0) {
            savedTabs[domainName] = tabs;
        }
    });
    return Object.keys(savedTabs).length > 0 ? {
        savedTabs
    } : null;
}
// Mirrors exportTXT(): a domain name line, followed by one URL per line,
// followed by a blank line before the next domain. No title/savedAt data
// exists in this format, so imported tabs get title: "" and savedAt: 0.
function parseTXTBackup(text) {
    const savedTabs = {};
    let currentDomain = null;
    text.split(/\r?\n/).forEach(rawLine => {
        const line = rawLine.trim();
        if (!line) {
            currentDomain = null;
            return;
        }
        if (!currentDomain) {
            currentDomain = line;
            if (!savedTabs[currentDomain]) {
                savedTabs[currentDomain] = [];
            }
            return;
        }
        savedTabs[currentDomain].push({
            title: "",
            url: line,
            savedAt: 0
        });
    });
    Object.keys(savedTabs).forEach(domain => {
        if (savedTabs[domain].length === 0) {
            delete savedTabs[domain];
        }
    });
    return Object.keys(savedTabs).length > 0 ? {
        savedTabs
    } : null;
}

function parseBackup(text, filename = "") {
    const ext = (filename.split(".").pop() || "").toLowerCase();
    if (ext === "json") return parseJSONBackup(text);
    if (ext === "xml") return parseXMLBackup(text);
    if (ext === "txt") return parseTXTBackup(text);
    return (parseJSONBackup(text) || parseXMLBackup(text) || parseTXTBackup(text));
}

function mergeTabs(imported) {
    Object.entries(imported).forEach(([domain, tabs]) => {
        if (!data[domain]) data[domain] = [];
        tabs.forEach(tab => {
            const exists = data[domain].some(saved => saved.url === tab.url);
            if (!exists) {
                data[domain].push(tab);
            }
        });
    });
}

function mergeCollections(imported) {
    Object.entries(imported).forEach(([name, items]) => {
        if (!collections[name]) collections[name] = [];
        items.forEach(item => {
            const exists = collections[name].some(existing => existing.url === item.url);
            if (!exists) {
                collections[name].push(item);
            }
        });
    });
}
loadData();