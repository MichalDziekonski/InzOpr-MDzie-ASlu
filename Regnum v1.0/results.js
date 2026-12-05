async function loadTwoLocalJsons(
  paths = ["data/items.json", "data/tags.json"]
) {
  const results = await Promise.all(
    paths.map(async (path) => {
      const url = browser.runtime.getURL(path);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Błąd wczytywania ${path}: ${response.status}`);
      }

      return response.json();
    })
  );

  const [data1, data2] = results;
  return { data1, data2 };
}

function safeDecodeURIComponent(str) {
  try {
    return decodeURIComponent(str);
  } catch (_) {
    return str;
  }
}

function normalizeTitleKey(value = "") {
  return safeDecodeURIComponent(String(value))
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isIgnoredWikiTitle(title = "") {
  const normalized = normalizeTitleKey(title);
  if (!normalized) return true;

  const ignoredPrefixes = [
    "special:",
    "specjalna:",
    "portal:",
    "wikipedia:",
    "wikipedysta:",
    "user:",
    "talk:",
    "dyskusja:",
    "category:",
    "kategoria:",
    "file:",
    "plik:",
    "help:",
    "pomoc:",
    "template:",
    "szablon:",
  ];

  if (ignoredPrefixes.some((prefix) => normalized.startsWith(prefix))) {
    return true;
  }

  const ignoredExact = new Set([
    "main page",
    "strona główna",
    "wikipedia",
    "wikipedia, the free encyclopedia",
    "wikipedia, wolna encyklopedia",
  ]);

  return ignoredExact.has(normalized);
}

function cleanHistoryTitle(rawTitle = "") {
  const cleaned = String(rawTitle)
    .replace(/\s+[—–-]\s+Wikipedia(?:,\s*.*)?$/i, "")
    .replace(/\s+[—–-]\s+(Search results|Wyniki wyszukiwania)$/i, "")
    .trim();

  return isIgnoredWikiTitle(cleaned) ? "" : cleaned;
}

function extractTitleFromUrl(rawUrl = "") {
  try {
    const parsed = new URL(rawUrl);

    if (parsed.pathname === "/" || parsed.pathname === "/wiki/") {
      return "";
    }

    const titleParam = parsed.searchParams.get("title");
    const searchParam = parsed.searchParams.get("search");

    if (
      titleParam &&
      normalizeTitleKey(titleParam).startsWith("special:search")
    ) {
      if (searchParam) {
        const fromSearch = safeDecodeURIComponent(
          searchParam.replace(/\+/g, " ")
        ).trim();
        return isIgnoredWikiTitle(fromSearch) ? "" : fromSearch;
      }
      return "";
    }

    if (titleParam) {
      const fromParam = safeDecodeURIComponent(titleParam)
        .replace(/_/g, " ")
        .trim();
      return isIgnoredWikiTitle(fromParam) ? "" : fromParam;
    }

    const wikiMatch = parsed.pathname.match(/\/wiki\/([^/?#]+)/i);
    if (wikiMatch && wikiMatch[1]) {
      const fromWiki = safeDecodeURIComponent(wikiMatch[1])
        .replace(/_/g, " ")
        .trim();
      return isIgnoredWikiTitle(fromWiki) ? "" : fromWiki;
    }
  } catch (_) {
    // Ignoruj niepoprawne adresy URL
  }

  return "";
}

function extractArticleCandidatesFromHistoryItem(item) {
  const candidates = [];

  if (item?.title) {
    const fromTitle = cleanHistoryTitle(item.title);
    if (fromTitle) candidates.push(fromTitle);
  }

  if (item?.url) {
    const fromUrl = extractTitleFromUrl(item.url);
    if (fromUrl) candidates.push(fromUrl);
  }

  return candidates;
}

function buildTargetFromHistory(data1, historyItems) {
  const historyTitleKeys = new Set();

  for (const item of historyItems || []) {
    const candidates = extractArticleCandidatesFromHistoryItem(item);
    for (const name of candidates) {
      historyTitleKeys.add(normalizeTitleKey(name));
    }
  }

  const targetArticles = [];
  const targetNames = [];
  const targetIds = new Set();

  for (const item of Array.isArray(data1) ? data1 : []) {
    if (!item || item.id === undefined || item.name === undefined) continue;

    const articleName = String(item.name);
    if (historyTitleKeys.has(normalizeTitleKey(articleName))) {
      targetArticles.push({ id: item.id, name: articleName });
      targetNames.push(articleName);
      targetIds.add(item.id);
    }
  }

  return {
    targetArticles,
    targetNames,
    targetIds,
  };
}

function normalizeTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.filter(
      (tag) => tag !== undefined && tag !== null && tag !== ""
    );
  }
  if (typeof rawTags === "string" && rawTags !== "") {
    return [rawTags];
  }
  return [];
}

function getTopTagsFromTarget(data2, targetIds, limit = 10) {
  const tagCounts = new Map();

  for (const item of Array.isArray(data2) ? data2 : []) {
    if (!item) continue;

    const articleIds = Array.isArray(item.article_ids) ? item.article_ids : [];
    const overlapCount = articleIds.reduce(
      (count, aid) => count + (targetIds.has(aid) ? 1 : 0),
      0
    );

    if (overlapCount > 0) {
      const tags = normalizeTags(item.tag ?? item.tags);
      for (const tag of tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + overlapCount);
      }
    }
  }

  return Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

function isPortalArticle(name = "") {
  return normalizeTitleKey(name).startsWith("portal:");
}

function rankArticlesByTopTags(
  data1,
  data2,
  topTagsEntries,
  targetIds = new Set(),
  topArticlesLimit = 8
) {
  const topTagsSet = new Set(topTagsEntries.map(([tag]) => tag));
  const idTagMatches = new Map();

  for (const item of Array.isArray(data2) ? data2 : []) {
    if (!item) continue;

    const itemTags = normalizeTags(item.tag ?? item.tags);
    const matchedTags = itemTags.filter((tag) => topTagsSet.has(tag));

    if (matchedTags.length > 0) {
      const articleIds = Array.isArray(item.article_ids) ? item.article_ids : [];

      for (const aid of articleIds) {
        if (targetIds.has(aid)) continue;

        if (!idTagMatches.has(aid)) {
          idTagMatches.set(aid, new Set());
        }
        const currentSet = idTagMatches.get(aid);
        for (const tag of matchedTags) {
          currentSet.add(tag);
        }
      }
    }
  }

  const idToName = new Map();
  for (const item of Array.isArray(data1) ? data1 : []) {
    if (item && item.id !== undefined && item.name !== undefined) {
      idToName.set(item.id, String(item.name));
    }
  }

  return Array.from(idTagMatches.entries())
    .map(([aid, matchedSet]) => ({
      id: aid,
      name: idToName.get(aid) ?? "Unknown Name",
      matchedCount: matchedSet.size,
      matchedTags: Array.from(matchedSet),
    }))
    .filter((article) => !isPortalArticle(article.name))
    .sort((a, b) => b.matchedCount - a.matchedCount)
    .slice(0, topArticlesLimit);
}

function buildWikiUrl(articleName, lang = "en") {
  const slug = encodeURIComponent(String(articleName).trim().replace(/\s+/g, "_"));
  return `https://${lang}.wikipedia.org/wiki/${slug}`;
}

function renderStatusCard(container, message, extraClass = "empty-card") {
  if (!container) return;
  container.innerHTML = "";

  const div = document.createElement("div");
  div.className = `article-card ${extraClass}`;
  div.textContent = message;
  container.appendChild(div);
}

function renderRecommendedArticles(container, rankedArticles, topTagsLimit) {
  if (!container) return;
  container.innerHTML = "";

  if (!rankedArticles || rankedArticles.length === 0) {
    renderStatusCard(
      container,
      "Brak polecanych artykułów na podstawie historii."
    );
    return;
  }

  for (const article of rankedArticles) {
    const card = document.createElement("div");
    card.className = "article-card recommended-card";

    const link = document.createElement("a");
    link.href = buildWikiUrl(article.name, "en");
    link.textContent = article.name;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "article-title";

    const meta = document.createElement("div");
    meta.className = "article-meta";
    meta.textContent = `Dopasowane tagi (${article.matchedCount}/${topTagsLimit}): ${article.matchedTags.join(", ")}`;

    card.appendChild(link);
    card.appendChild(meta);
    container.appendChild(card);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const container =
    document.getElementById("history-list") ||
    document.getElementById("recommended-list");

  const historyLimit = 25;
  const topTagsLimit = 10;
  const recommendedLimit = 8;

  try {
    const rawHistoryItems = await browser.history.search({
      text: "wikipedia.org",
      maxResults: historyLimit,
      startTime: 0,
    });

    const historyItems = (rawHistoryItems || [])
      .sort((a, b) => (b.lastVisitTime ?? 0) - (a.lastVisitTime ?? 0))
      .slice(0, historyLimit);

    if (historyItems.length === 0) {
      renderStatusCard(
        container,
        "Brak historii z Wikipedii — nie można wyznaczyć polecanych artykułów."
      );
      return;
    }

    const { data1, data2 } = await loadTwoLocalJsons([
      "data/items.json",
      "data/tags.json",
    ]);

    const { targetNames, targetIds } = buildTargetFromHistory(
      data1,
      historyItems
    );

    if (targetIds.size === 0) {
      renderStatusCard(
        container,
        "Nie znaleziono pasujących artykułów w ostatnich 25 wpisach historii."
      );
      return;
    }

    const topTags = getTopTagsFromTarget(data2, targetIds, topTagsLimit);
    const topRecommended = rankArticlesByTopTags(
      data1,
      data2,
      topTags,
      targetIds,
      recommendedLimit
    );

    renderRecommendedArticles(container, topRecommended, topTagsLimit);

    console.log("Target z 25 ostatnich wpisów historii:", targetNames);
    console.log("Top 8 polecanych artykułów:", topRecommended);
  } catch (err) {
    console.error("Błąd podczas ładowania polecanych artykułów:", err);
    renderStatusCard(
      container,
      "Nie udało się wczytać polecanych artykułów."
    );
  }
});