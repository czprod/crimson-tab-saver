async function openManager() {
    const managerUrl = chrome.runtime.getURL("saved.html");
    const tabs = await chrome.tabs.query({
        url: managerUrl
    });
    if (tabs.length > 0) {
        await chrome.tabs.update(tabs[0].id, {
            active: true
        });
        await chrome.windows.update(tabs[0].windowId, {
            focused: true
        });
    } else {
        await chrome.tabs.create({
            url: managerUrl
        });
    }
}

function cleanURL(rawUrl) {
    try {
        const url = new URL(rawUrl);
        url.hostname = url.hostname.replace(/^www\./, "");
        const removeParams = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ref"];
        removeParams.forEach(param => {
            url.searchParams.delete(param);
        });
        let result = url.toString();
        if (result.endsWith("?")) result = result.slice(0, -1);
        return result;
    } catch (e) {
        return rawUrl;
    }
}

function getDomain(url) {
    try {
        return new URL(url).hostname.replace("www.", "");
    } catch {
        return null;
    }
}

function mergeTabs(existing, grouped) {
    for (const domain in grouped) {
        if (!existing[domain]) existing[domain] = [];
        grouped[domain].forEach(tab => {
            const exists = existing[domain].some(savedTab => savedTab.url === tab.url);
            if (!exists) existing[domain].push(tab);
        });
    }
    return existing;
}
document.getElementById("save").addEventListener("click", async () => {
    const tabs = await chrome.tabs.query({});
    const grouped = {};
    const existing = (await chrome.storage.local.get("savedTabs")).savedTabs || {};
    tabs.forEach(tab => {
        if (!tab.url) return;
        const cleaned = cleanURL(tab.url);
        try {
            const url = new URL(cleaned);
            const domain = url.hostname;
            if (!grouped[domain]) grouped[domain] = [];
            grouped[domain].push({
                title: tab.title || cleaned,
                url: cleaned,
                savedAt: Date.now()
            });
        } catch (e) {}
    });
    const merged = mergeTabs(existing, grouped);
    await chrome.storage.local.set({
        savedTabs: merged
    });
    await openManager();
});
document.getElementById("openManager").addEventListener("click", async () => {
    await openManager();
});