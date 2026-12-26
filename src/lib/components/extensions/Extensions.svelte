<script lang="ts">
  import { untrack } from "svelte";
  import { page } from "$app/state";
  import { CircleNotch, X, Check, HardDrives, FileArrowUp } from "phosphor-svelte";
  import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
  import { platformService } from "#lib/platform-service/index.ts";
  import { addToast }      from "#lib/state/notifications.svelte.ts";
  import { settingsState, updateSettings } from "#lib/state/settings.svelte.ts";
  import type { Extension, SourcePreference } from "#lib/server-adapters/types.ts";
  import { loadInstalledExtensions, applyInstalledExtensionMutation, peekInstalledExtensions } from "#lib/state/installedExtensions.svelte.ts";
  import { matchesFilter, groupExtensions, validateUrl, type Filter, type Panel } from "#lib/components/extensions/lib/extensionHelpers.ts";
  import { libraryCountByPkg, type LibraryManga } from "#lib/components/extensions/lib/extensionLibrary.ts";
  import { loadExtensionLibrarySnapshot } from "#lib/components/extensions/lib/extensionLibrarySnapshot.ts";
  import { shouldAutoSyncRepositories } from "#lib/components/extensions/lib/repositorySyncPolicy.ts";
  import { canonicalLang, LANG_ALL } from "#lib/core/lang.ts";
  import { normalizeGlobalSourceLanguageSettings, orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";
  import { sourceErrorInfo } from "#lib/core/sourceErrors.ts";
  import type { ExtensionHealthRecord } from "#lib/types/settings.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { seriesState } from "#lib/state/series.svelte.ts";
  import ExtensionFilters       from "#lib/components/extensions/ExtensionFilters.svelte";
  import ExtensionCard          from "#lib/components/extensions/ExtensionCard.svelte";
  import ExtensionSettingsPanel from "#lib/components/extensions/panels/ExtensionSettingsPanel.svelte";
  import ExtensionLibrary       from "#lib/components/extensions/ExtensionLibrary.svelte";
  import ExtensionHealthPanel from "#lib/components/extensions/panels/ExtensionHealthPanel.svelte";
  import { filterHealthEligibleExtensions, isHealthCheckLanguage, pruneExtensionHealthRecords, summarizeExtensionHealth } from "#lib/components/extensions/lib/extensionHealth.ts";
  import { startPerformanceSpan } from "#lib/core/performance/performanceMetrics.ts";
    import { assessExtensionPreferences, type ExtensionSetupAssessment } from "#lib/components/extensions/lib/extensionCredentialHints.ts";

  const anims      = $derived(settingsState.settings.qolAnimations ?? true);
  const cropCovers  = $derived(settingsState.settings.libraryCropCovers ?? true);
  const statsAlways = $derived(settingsState.settings.libraryStatsAlways ?? false);

  let tabsEl       = $state<HTMLDivElement | undefined>(undefined);
  let tabIndicator = $state({ left: 0, width: 0 });

  function updateIndicator() {
    if (!tabsEl) return;
    const active = tabsEl.querySelector<HTMLElement>(".tab.active");
    if (!active) return;
    tabIndicator = { left: active.offsetLeft, width: active.offsetWidth };
  }

  const PAGE = 60;
  let installedExts: Extension[] = $state([]);
  let browse:        Extension[] = $state([]);
  let browseTotal   = $state(0);
  let browseOffset  = $state(0);
  let browseExhausted = $state(false);
  let browseLanguages = $state<string[]>([]);
  let browseLoading  = $state(false);
  let browseGen      = 0;
  let listEl         = $state<HTMLDivElement | undefined>(undefined);

  let loading      = $state(true);
  let refreshing   = $state(false);
  let filter     = $state<Filter>("installed");
  let search     = $state("");
  let langFilter = $state<string | null>(null);
  const contentTypeFilter = $derived(settingsState.settings.contentTypeFilter);
  const sourceLanguageSettings = $derived(normalizeGlobalSourceLanguageSettings(
    settingsState.settings.enabledExtensionLangs,
    settingsState.settings.extensionLanguageOrder,
  ));
  const matchesType = (ct: string | null | undefined) => ct !== "ANIME" && (contentTypeFilter === "all" || ct === contentTypeFilter);
  let localMedia = $state<{ contentType: string }[]>([]);
  const localMangaCount = $derived(String(localMedia.filter((m) => matchesType(m.contentType)).length));
  let working      = $state(new Set<string>());
  let updatingAll  = $state(false);
  let expanded     = $state(new Set<string>());
  let panel        = $state<Panel>(null);

  const serverTab = $derived(filter === "available" || filter === "all");

  const extensions = $derived(
    (filter === "installed" ? installedExts
    : filter === "updates" ? installedExts.filter((e) => e.needsUpdate)
    : browse).filter((e) => e.contentType !== "ANIME")
  );

  type SourceEntry  = { id: string; displayName: string };
  type SettingsTarget = { extensionName: string; iconUrl: string; sources: SourceEntry[] };
  type LibraryTarget  = { extensionId: string; extensionName: string; iconUrl: string };

  let settingsTarget = $state<SettingsTarget | null>(null);
  let libraryTarget  = $state<LibraryTarget | null>(null);
  let sourcesByExtension = $state<Record<string, SourceEntry[]>>({});
  let libraryCountByExtension = $state<Record<string, number>>({});
  let removedLibraryCount = $state(0);
  let preferenceAssessments = $state<Record<string, ExtensionSetupAssessment>>({});

  function onPreferencesLoaded(extensionId: string, preferences: SourcePreference[]) {
    preferenceAssessments = {
      ...preferenceAssessments,
      [extensionId]: assessExtensionPreferences(preferences),
    };
  }

  function extensionRowID(extensionID: string): string {
    return extensionID.split("@", 1)[0];
  }

  function invalidatePreferenceAssessments(extensionID: string, changedId?: string) {
    const rowID = extensionRowID(extensionID);
    const affectedIds = new Set([
      ...installedExts.filter((extension) => extensionRowID(extension.id) === rowID).map((extension) => extension.id),
      ...browse.filter((extension) => extensionRowID(extension.id) === rowID).map((extension) => extension.id),
      ...(sourcesByExtension[rowID] ?? []).map((source) => source.id),
      ...(changedId ? [changedId] : []),
    ]);
    if (affectedIds.size === 0) return;
    const next = { ...preferenceAssessments };
    affectedIds.forEach((id) => delete next[id]);
    preferenceAssessments = next;
  }
  let checkingHealthIds = $state(new Set<string>());
  const healthRecords = $derived(settingsState.settings.extensionHealth ?? {});
  const healthExtensions = $derived(filterHealthEligibleExtensions(installedExts));
  const healthSummary = $derived(summarizeExtensionHealth(healthExtensions, healthRecords));
  let healthOpen = $state(false);
  let healthScanRunning = $state(false);
  let healthScanStopRequested = $state(false);
  let healthScanProgress = $state({ completed: 0, total: 0 });
  let pendingUninstall: { extensionId: string; extensionName: string; iconUrl: string; count: number } | null = $state(null);

  $effect(() => { filter; extensions; if (anims) requestAnimationFrame(() => requestAnimationFrame(updateIndicator)); });

  let externalUrl    = $state("");
  let installing     = $state(false);
  let installError   = $state<string | null>(null);
  let installSuccess = $state(false);

  let repos        = $state<string[]>([]);
  let reposLoading = $state(false);
  let newRepoUrl   = $state("");
  let repoError    = $state<string | null>(null);
  let savingRepos  = $state(false);

  async function measureExtensionPhase<T>(name: string, operation: () => Promise<T>): Promise<T> {
    const finish = startPerformanceSpan(name);
    try {
      const result = await operation();
      finish("success");
      return result;
    } catch (error) {
      finish("error");
      throw error;
    }
  }

  async function loadInstalled(force = false) {
    const acc = await loadInstalledExtensions(force);
    installedExts = acc;
    const currentHealth = settingsState.settings.extensionHealth ?? {};
    const retainedHealth = pruneExtensionHealthRecords(currentHealth, acc);
    if (Object.keys(retainedHealth).length !== Object.keys(currentHealth).length) {
      updateSettings({ extensionHealth: retainedHealth });
    }
  }

  async function loadMoreBrowse(gen = browseGen) {
    if (browseLoading || browseExhausted || gen !== browseGen) return;
    if (browseOffset > 0 && browseOffset >= browseTotal) return;
    browseLoading = true;
    try {
      const { items, total, languages } = await tsunagu.extensions({
        query: search.trim() || undefined,
        contentType: contentTypeFilter === "all" ? undefined : contentTypeFilter,
        lang: langFilter ?? undefined,
        installed: filter === "available" ? false : undefined,
        limit: PAGE,
        offset: browseOffset,
      });
      if (gen !== browseGen) return;
      browseOffset += items.length;
      browseTotal = total;
      browseExhausted = items.length === 0 || browseOffset >= total;
      // Catalogue discovery is independent from global search participation.
      const enabledItems = items.filter((e) => e.contentType !== "ANIME");
      const seen = new Set(browse.map((e) => `${e.repositoryId}::${e.packageName}::${canonicalLang(e.lang)}`));
      browse = [...browse, ...enabledItems.filter((e) => {
        const key = `${e.repositoryId}::${e.packageName}::${canonicalLang(e.lang)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })];
      if (!langFilter && languages?.length) {
        const available = new Set(languages.map(canonicalLang));
        browseLanguages = sourceLanguageSettings.extensionLanguageOrder.filter(
          (lang) => lang !== LANG_ALL && available.has(lang),
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (gen === browseGen) browseLoading = false;
    }
  }

  async function resetBrowse() {
    const gen = ++browseGen;
    browse = [];
    browseTotal = 0;
    browseOffset = 0;
    browseExhausted = false;
    browseLoading = false;
    if (!langFilter) browseLanguages = [];
    await loadMoreBrowse(gen);
  }

  function onListScroll() {
    if (!serverTab || !listEl || browseLoading) return;
    if (browseExhausted) return;
    if (listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 480) loadMoreBrowse();
  }

  function rebuildSources() {
    const byExtension: Record<string, SourceEntry[]> = {};
    const visible = orderSourcesByGlobalLanguage(
      installedExts,
      sourceLanguageSettings.extensionLanguageOrder,
    );
    for (const e of visible) {
      (byExtension[extensionRowID(e.id)] ??= []).push({ id: e.id, displayName: e.displayName });
    }
    sourcesByExtension = byExtension;
  }

  async function load(forceInstalled = false) {
    // Extension cards can appear as soon as their own query finishes. Library counts
    // are secondary metadata and must not hold the entire Extensions screen behind it.
    const finishLibraryCounts = startPerformanceSpan("extensions.library_counts");
    const libraryEntriesPromise = loadExtensionLibrarySnapshot().then((entries) => {
      finishLibraryCounts(entries.length ? "success" : "empty");
      return entries;
    }).catch((e) => {
      finishLibraryCounts("error");
      console.error(e);
      libraryCountByExtension = {};
      return null;
    });
    try { await loadInstalled(forceInstalled); } catch (e) { console.error(e); }
    rebuildSources();

    void libraryEntriesPromise.then((libraryEntries) => {
      if (!libraryEntries) return;
      const extensionIdBySourceId = new Map(installedExts.map((extension) => [extensionRowID(extension.id), extensionRowID(extension.id)]));
      const mapped: LibraryManga[] = libraryEntries.map((entry) => ({
        id:            entry.id,
        title:         entry.title,
        thumbnailUrl:  entry.thumbnailUrl ?? "",
        unreadCount:   entry.unreadCount,
        downloadCount: entry.downloadCount,
        source:        entry.source ? { id: entry.source.id, displayName: entry.source.displayName } : null,
        sources:       entry.sources ?? [],
      }));
      removedLibraryCount = new Set(mapped
        .filter((entry) => (entry.sources ?? []).some((source) => source.kind === "extension" && !source.available))
        .map((entry) => entry.id)).size;
      libraryCountByExtension = libraryCountByPkg(mapped, (sourceId) => extensionIdBySourceId.get(extensionRowID(sourceId)));
    }).catch((e) => {
      console.error(e);
      libraryCountByExtension = {};
    });
  }

  async function loadLocalManga() {
    try {
      localMedia = await tsunagu.rescanLocalMedia();
    } catch { localMedia = []; }
  }

  async function fetchFromRepo() {
    if (refreshing) return;
    refreshing = true;
    try {
      await syncRepositoriesAndRefresh();
      const updates = installedExts.filter((e) => e.needsUpdate).length;
      addToast(updates
        ? { kind: "info", title: t("extensions.toast.refreshed"), body: t("extensions.toast.updatesAvailable", { count: updates }) }
        : { kind: "success", title: t("extensions.toast.refreshed"), body: t("extensions.toast.upToDate") });
    } catch (e) {
      console.error(e);
      addToast({ kind: "error", title: t("extensions.toast.refreshFailed"), body: e instanceof Error ? e.message : String(e) });
    } finally { refreshing = false; }
  }

  let repoObjs = $state<{ id: string; indexUrl: string }[]>([]);
  let repositoryRefreshInFlight: Promise<void> | null = null;

  // The same refresh path backs automatic stale-index checks and the explicit button.
  // A single in-flight operation prevents the two entry points from syncing twice.
  async function syncRepositoriesAndRefresh(): Promise<void> {
    if (repositoryRefreshInFlight) return repositoryRefreshInFlight;
    const operation = (async () => {
      await tsunagu.syncRepositories();
      await load(true);
      if (serverTab) await resetBrowse();
    })();
    repositoryRefreshInFlight = operation;
    try {
      await operation;
    } finally {
      if (repositoryRefreshInFlight === operation) repositoryRefreshInFlight = null;
    }
  }

  async function maybeAutoSyncStaleRepositories(): Promise<void> {
    try {
      const current = await tsunagu.repositories();
      if (!shouldAutoSyncRepositories(current)) return;
      await syncRepositoriesAndRefresh();
    } catch (error) {
      // Repository freshness must never block the Extension screen from rendering.
      console.error(error);
    }
  }

  async function loadRepos() {
    reposLoading = true;
    try {
      repoObjs = await tsunagu.repositories();
      repos = repoObjs.map(r => r.indexUrl);
    } catch (e) { console.error(e); }
    finally { reposLoading = false; }
  }

  async function addRepo() {
    const url = newRepoUrl.trim();
    const err = validateUrl(url);
    if (err) { repoError = err; return; }
    if (repos.includes(url)) { repoError = t("extensions.repos.alreadyAdded"); return; }
    repoError = null; newRepoUrl = "";
    savingRepos = true;
    try {
      const repo = await tsunagu.addRepository(url);
      await loadRepos();
      addToast({ kind: "success", title: t("extensions.toast.repoAdded"), body: url });
      try {
        await tsunagu.syncRepository(repo.id);
        await load(true);
        panel = null;
        filter = "available";
        langFilter = null;
        await resetBrowse();
      } catch (e) { console.error(e); }
    } catch (e: any) {
      repoError = e instanceof Error ? e.message : t("extensions.repos.saveFailed");
    } finally { savingRepos = false; }
  }

  async function removeRepo(url: string) {
    const target = repoObjs.find(r => r.indexUrl === url);
    if (!target) return;
    savingRepos = true;
    try {
      await tsunagu.deleteRepository(target.id);
      await loadRepos();
      addToast({ kind: "info", title: t("extensions.toast.repoRemoved"), body: url });
    } catch (e: any) {
      repoError = e instanceof Error ? e.message : t("extensions.repos.removeFailed");
    } finally { savingRepos = false; }
  }

  function syncBrowseFlags() {
    if (browse.length === 0) return;
    const map = new Map(installedExts.map((e) => [e.id, e]));
    browse = browse.map((e) => map.get(e.id) ?? { ...e, installed: false, needsUpdate: false, installedVersion: null });
  }

  async function refreshAfterMutate(forceInstalled = false) {
    await measureExtensionPhase("extensions.catalog_refresh", async () => {
      await load(forceInstalled);
      syncBrowseFlags();
    });
  }

  function syncInstalledFromSharedCache() {
    const cached = peekInstalledExtensions();
    if (!cached) return;
    installedExts = [...cached];
    rebuildSources();
    syncBrowseFlags();
  }

  async function mutate(extensionId: string, op: "install" | "update" | "uninstall", reload = true): Promise<boolean> {
    if (op === "uninstall") {
      const count = libraryCountByExtension[extensionRowID(extensionId)] ?? 0;
      if (count > 0) {
        const ext = installedExts.find((item) => item.id === extensionId);
        pendingUninstall = {
          extensionId,
          extensionName: ext?.name ?? extensionId,
          iconUrl: ext?.iconUrl ?? "",
          count,
        };
        return false;
      }
    }
    return performMutate(extensionId, op, reload);
  }

  async function performMutate(extensionId: string, op: "install" | "update" | "uninstall", reload = true): Promise<boolean> {
    working = new Set(working).add(extensionId);
    const label = extensions.find((e) => e.id === extensionId)?.name
      ?? browse.find((e) => e.id === extensionId)?.name ?? extensionId;
    try {
      const changed = await measureExtensionPhase(`extensions.${op}.server_mutation`, () =>
        op === "install"
          ? tsunagu.installExtension(extensionId)
          : op === "update"
            ? tsunagu.updateExtension(extensionId)
            : tsunagu.uninstallExtension(extensionId),
      );
      invalidatePreferenceAssessments(extensionId, changed.id);
      applyInstalledExtensionMutation(changed, op);
      syncInstalledFromSharedCache();
      if (reload) await refreshAfterMutate();
      if (reload) addToast({
        install:   { kind: "download" as const, title: t("extensions.toast.installed"), body: label },
        update:    { kind: "success"  as const, title: t("extensions.toast.updated"),   body: label },
        uninstall: { kind: "info"     as const, title: t("extensions.toast.removed"),   body: label },
      }[op]);
      return true;
    } catch (e: any) {
      if (reload) await refreshAfterMutate(true);
      addToast({ kind: "error", title: t("extensions.toast.error"), body: e instanceof Error ? e.message : String(e) });
      return false;
    } finally {
      working.delete(extensionId); working = new Set(working);
    }
  }

  async function checkExtensionHealth(ext: Extension, fromScan = false): Promise<boolean> {
    if (!ext.installed || !ext.enabled || !isHealthCheckLanguage(ext.lang) || (healthScanRunning && !fromScan) || checkingHealthIds.has(ext.id)) return false;
    checkingHealthIds = new Set(checkingHealthIds).add(ext.id);
    let record: ExtensionHealthRecord;
    try {
      const response = ext.supportsLatest
        ? await tsunagu.latestUpdates(ext.id, 1)
        : await tsunagu.popularManga(ext.id, 1);
      record = { checkedAt: Date.now(), status: "ok", resultCount: response.results.length };
    } catch (cause: unknown) {
      const info = sourceErrorInfo(cause);
      record = {
        checkedAt: Date.now(),
        status: "error",
        errorCode: info?.code ?? "INTERNAL",
        message: info?.label ?? (cause instanceof Error ? cause.message : String(cause)),
      };
    } finally {
      const next = new Set(checkingHealthIds);
      next.delete(ext.id);
      checkingHealthIds = next;
    }
    const currentHealth = settingsState.settings.extensionHealth ?? {};
    updateSettings({ extensionHealth: { ...currentHealth, [ext.id]: record } });
    return true;
  }

  async function scanInstalledExtensionHealth() {
    if (healthScanRunning) return;
    const targets = healthExtensions.filter((extension) =>
      extension.enabled && !checkingHealthIds.has(extension.id)
    );
    if (targets.length === 0) {
      addToast({ kind: "info", title: t("extensions.health.scanEmpty") });
      return;
    }

    healthScanRunning = true;
    healthScanStopRequested = false;
    healthScanProgress = { completed: 0, total: targets.length };
    let cursor = 0;
    let completed = 0;

    const worker = async () => {
      while (!healthScanStopRequested) {
        const index = cursor++;
        if (index >= targets.length) return;
        await checkExtensionHealth(targets[index], true);
        completed += 1;
        healthScanProgress = { completed, total: targets.length };
      }
    };

    try {
      await Promise.all(Array.from({ length: Math.min(2, targets.length) }, () => worker()));
    } finally {
      healthScanRunning = false;
    }

    const stopped = healthScanStopRequested;
    healthScanStopRequested = false;
    addToast({
      kind: stopped ? "info" : "success",
      title: t(stopped ? "extensions.health.scanStopped" : "extensions.health.scanComplete"),
      body: t("extensions.health.scanResult", { completed, total: targets.length }),
    });
  }

  function closeHealthPanel() {
    if (healthScanRunning) healthScanStopRequested = true;
    healthOpen = false;
  }

  function reviewBeforeUninstall() {
    if (!pendingUninstall) return;
    libraryTarget = {
      extensionId: pendingUninstall.extensionId,
      extensionName: pendingUninstall.extensionName,
      iconUrl: pendingUninstall.iconUrl,
    };
    pendingUninstall = null;
  }

  async function confirmUninstallAnyway() {
    const pending = pendingUninstall;
    if (!pending) return;
    pendingUninstall = null;
    await performMutate(pending.extensionId, "uninstall");
  }

  async function updateAll() {
    // Installed catalog may expose one row per language variant; an APK update is
    // per local extension row, not per Source ID or package name.
    const pendingByRow = new Map<string, Extension>();
    for (const extension of pendingUpdates) {
      const rowID = extensionRowID(extension.id);
      if (!pendingByRow.has(rowID)) pendingByRow.set(rowID, extension);
    }
    const pending = [...pendingByRow.values()];
    if (!pending.length || updatingAll) return;
    updatingAll = true;
    let updated = 0;
    for (const ext of pending) if (await mutate(ext.id, "update", false)) updated++;
    await refreshAfterMutate(true);
    updatingAll = false;
    // Each failure already showed its own error, so this only says how many went through.
    const failed = pending.length - updated;
    if (failed === 0) addToast({ kind: "success", title: t("extensions.toast.allUpdated"), body: t("extensions.toast.allUpdatedBody", { count: updated }) });
    else addToast({ kind: "error", title: t("extensions.toast.someUpdated"), body: t("extensions.toast.someUpdatedBody", { updated, total: pending.length }) });
  }

  async function installExternal() {
    const url = externalUrl.trim();
    const err = validateUrl(url, ".apk");
    if (err) { installError = err; return; }
    installing = true; installError = null; installSuccess = false;
    try {
      const installed = await measureExtensionPhase(
        "extensions.install_external.server_mutation",
        () => tsunagu.installExternalExtension(url),
      );
      applyInstalledExtensionMutation(installed, "install");
      syncInstalledFromSharedCache();
      installSuccess = true; externalUrl = "";
      await refreshAfterMutate();
      addToast({ kind: "download", title: t("extensions.toast.installed"), body: url.split("/").pop() ?? url });
      setTimeout(() => { panel = null; installSuccess = false; }, 1500);
    } catch (e: any) {
      installError = e instanceof Error ? e.message : t("extensions.toast.installFailed");
      addToast({ kind: "error", title: t("extensions.toast.installFailed"), body: installError });
    } finally { installing = false; }
  }

  async function installFile() {
    if (installing) return;
    installError = null; installSuccess = false;
    try {
      const file = await platformService.pickExtensionFile();
      if (!file) return;
      installing = true;
      const ext = await measureExtensionPhase(
        "extensions.install_file.server_mutation",
        () => tsunagu.installExtensionFile(file.name, file.bytes),
      );
      installSuccess = true;
      // The file endpoint returns only the package identity, so refresh the canonical installed catalog.
      await refreshAfterMutate(true);
      addToast({ kind: "download", title: t("extensions.toast.installed"), body: ext.name || file.name });
      setTimeout(() => { panel = null; installSuccess = false; }, 1500);
    } catch (e: any) {
      installError = e instanceof Error ? e.message : t("extensions.toast.installFailed");
      addToast({ kind: "error", title: t("extensions.toast.installFailed"), body: installError });
    } finally { installing = false; }
  }

  function openPanel(p: Panel) {
    panel = panel === p ? null : p;
    installError = null; installSuccess = false; externalUrl = "";
    repoError = null; newRepoUrl = "";
    if (p === "repos") loadRepos();
  }

  function toggleExpand(groupKey: string) {
    const next = new Set(expanded);
    next.has(groupKey) ? next.delete(groupKey) : next.add(groupKey);
    expanded = next;
  }

  function setFilter(f: Filter) {
    if (f === filter) return;
    filter = f;
    langFilter = null;
  }

  // Case, spaces and punctuation don't count, so "novelarchive" finds "Novel Archive".
  const fold = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const searchKey = $derived(fold(search));

  const showLocal = $derived(
    (filter === "installed" || filter === "all") &&
    (searchKey === "" || "localsource".includes(searchKey))
  );
  const showRemoved = $derived(
    (filter === "installed" || filter === "all") &&
    removedLibraryCount > 0 &&
    (searchKey === "" || "unavailablesources".includes(searchKey) || "removedsources".includes(searchKey))
  );

  const allGroups = $derived(groupExtensions(extensions, sourceLanguageSettings.extensionLanguageOrder));

  const groups = $derived(allGroups.flatMap((group) => {
    const all = [group.primary, ...group.variants];
    // A language filter must change the variants passed to the card, not merely
    // keep the whole group visible because one sibling matched.
    const visible = langFilter === null
      ? all
      : all.filter((extension) => canonicalLang(extension.lang) === canonicalLang(langFilter));
    if (visible.length === 0) return [];
    const [primary, ...variants] = visible;
    // The server already applied the search; filtering again flashes stale matches.
    const matchesSearch = serverTab || searchKey === "" || visible.some((e) =>
      fold(e.name).includes(searchKey) || fold(e.lang) === searchKey || fold(e.packageName).includes(searchKey));
    const matchesTab = visible.some((e) => matchesFilter(e, filter));
    const matchesType = contentTypeFilter === "all" || visible.some((e) => e.contentType === contentTypeFilter);
    return matchesSearch && matchesTab && matchesType
      ? [{ ...group, primary, variants }]
      : [];
  }));

  const availableLangs = $derived.by(() => {
    const discovered = serverTab
      ? browseLanguages
      : [...new Set(
          extensions
            .filter((e) => matchesFilter(e, filter))
            .filter((e) => contentTypeFilter === "all" || e.contentType === contentTypeFilter)
            .map((e) => canonicalLang(e.lang)),
        )];
    return sourceLanguageSettings.extensionLanguageOrder.filter(
      (lang) => lang !== LANG_ALL && discovered.includes(lang),
    );
  });


  const pendingUpdates = $derived(installedExts.filter((e) => e.needsUpdate && matchesType(e.contentType)));
  const updateCount    = $derived(pendingUpdates.length);

  let searchDebounce: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const active = serverTab;
    search; contentTypeFilter; langFilter; filter;
    if (!active) return;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => { resetBrowse(); }, 250);
  });

  $effect(() => {
    const order = sourceLanguageSettings.extensionLanguageOrder;
    // Global language preferences may affect variant priority, never catalogue visibility.
    order;
    untrack(() => rebuildSources());
  });

  $effect(() => {
    untrack(async () => {
      loadLocalManga();
      await load();
      loading = false;
      // Check freshness only after the installed extension cards have been loaded.
      // The lookup/sync runs in the background and never holds the screen open.
      void maybeAutoSyncStaleRepositories();
    });
  });

  $effect(() => {
    if (!panel) return;
    function onMouseDown(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".ext-panel, .icon-btn")) panel = null;
    }
    document.addEventListener("mousedown", onMouseDown, true);
    return () => document.removeEventListener("mousedown", onMouseDown, true);
  });

  function focusOnMount(node: HTMLElement) { node.focus(); }

  $effect(() => {
    const session = seriesState.batchMigrationSearchSession;
    if (page.url.pathname !== "/extensions" || session?.stage !== "return" || loading || libraryTarget) return;
    libraryTarget = {
      extensionId: session.packageName,
      extensionName: session.sourceName || session.packageName,
      iconUrl: session.sourceIconUrl || "",
    };
  });
</script>

{#if libraryTarget}
  <ExtensionLibrary
    extensionId={libraryTarget.extensionId}
    extensionName={libraryTarget.extensionName}
    iconUrl={libraryTarget.iconUrl}
    {cropCovers} {statsAlways} {anims}
    sources={sourcesByExtension[extensionRowID(libraryTarget.extensionId)] ?? []}
    onBack={() => { const wasLocal = libraryTarget?.extensionId === '__local__'; libraryTarget = null; if (wasLocal) loadLocalManga(); }}
    onSettings={() => { settingsTarget = { extensionName: libraryTarget!.extensionName, iconUrl: libraryTarget!.iconUrl, sources: sourcesByExtension[extensionRowID(libraryTarget!.extensionId)] ?? [] }; }}
  />
{:else}
  <div class="root anim-screen-in">
    <ExtensionFilters
      {filter} {search} {panel} {refreshing} {updateCount} {availableLangs} {langFilter}
      {anims} {tabIndicator} {updatingAll}
      bind:tabsEl
      onFilter={setFilter}
      onSearch={(q) => search = q}
      onLang={(l) => langFilter = l}
      onPanel={openPanel}
      onRefresh={fetchFromRepo}
      onUpdateAll={updateAll}
      {healthOpen}
      healthIssueCount={healthSummary.issues}
      healthUncheckedCount={healthSummary.unchecked}
      onToggleHealth={() => healthOpen = !healthOpen}
    />

    {#if healthOpen}
      <ExtensionHealthPanel
        extensions={healthExtensions}
        {healthRecords}
        libraryCounts={libraryCountByExtension}
        checkingIds={checkingHealthIds}
        scanning={healthScanRunning}
        progress={healthScanProgress}
        onCheck={(extension) => void checkExtensionHealth(extension)}
        onScan={() => void scanInstalledExtensionHealth()}
        onStopScan={() => healthScanStopRequested = true}
        onClose={closeHealthPanel}
      />
    {/if}

    {#if panel === "apk"}
      <div class="ext-panel" class:ext-panel-anim={anims}>
        <div class="panel-header">
          <span class="panel-title-wrap"><span class="panel-title">{t("extensions.install.title")}</span></span>
        </div>
        <p class="panel-hint">{t("extensions.install.hint")}</p>
        <div class="ext-row">
          <input
            class="ext-input" class:error={installError}
            placeholder="https://example.com/extension.apk"
            bind:value={externalUrl} disabled={installing}
            oninput={() => installError = null}
            onkeydown={(e) => e.key === "Enter" && !installing && installExternal()}
            use:focusOnMount
          />
          <button class="install-btn" class:success={installSuccess}
            onclick={installExternal} disabled={installing || !externalUrl.trim()}>
            {#if installing}<CircleNotch size={13} weight="light" class="anim-spin" />
            {:else if installSuccess}<Check size={13} weight="bold" /> {t("common.done")}
            {:else}{t("common.install")}{/if}
          </button>
          <button class="install-btn" onclick={installFile} disabled={installing} title={t("extensions.install.fromFile")}>
            <FileArrowUp size={13} weight="light" /> {t("extensions.install.file")}
          </button>
        </div>
        {#if installError}<div class="panel-error">{installError}</div>{/if}
      </div>
    {/if}

    {#if panel === "repos"}
      <div class="ext-panel" class:ext-panel-anim={anims}>
        <div class="panel-header">
          <span class="panel-title-wrap"><span class="panel-title">{t("extensions.repos.title")}</span></span>
        </div>
        <p class="panel-hint">{t("extensions.repos.hint")}</p>
        {#if reposLoading}
          <div class="repo-loading"><CircleNotch size={14} weight="light" class="anim-spin" style="color:var(--text-faint)" /></div>
        {:else}
          {#if repos.length === 0}
            <div class="repo-empty">{t("extensions.repos.empty")}</div>
          {:else}
            <div class="repo-list">
              {#each repos as url}
                <div class="repo-row">
                  <span class="repo-url">{url}</span>
                  <button class="repo-remove" onclick={() => removeRepo(url)} disabled={savingRepos} title={t("extensions.repos.remove")}>
                    {#if savingRepos}<CircleNotch size={12} weight="light" class="anim-spin" />{:else}<X size={12} weight="bold" />{/if}
                  </button>
                </div>
              {/each}
            </div>
          {/if}
          <div class="ext-row">
            <input
              class="ext-input" class:error={repoError}
              placeholder="https://example.com/index.min.json"
              bind:value={newRepoUrl} disabled={savingRepos}
              oninput={() => repoError = null}
              onkeydown={(e) => e.key === "Enter" && !savingRepos && addRepo()}
            />
            <button class="install-btn" onclick={addRepo} disabled={savingRepos || !newRepoUrl.trim()}>
              {#if savingRepos}<CircleNotch size={13} weight="light" class="anim-spin" />{:else}{t("common.add")}{/if}
            </button>
          </div>
          {#if repoError}<div class="panel-error">{repoError}</div>{/if}
        {/if}
      </div>
    {/if}

    {#if loading}
      <div class="empty"><CircleNotch size={16} weight="light" class="anim-spin" style="color:var(--text-faint)" /></div>
    {:else}
      <div class="list" bind:this={listEl} onscroll={onListScroll}>
        {#if showRemoved}
          <button type="button" class="local-row" onclick={() => libraryTarget = { extensionId: '__removed__', extensionName: t('extensions.library.removedSources'), iconUrl: '' }} title={t('extensions.library.openRemovedSources')}>
            <div class="local-icon"><HardDrives size={18} weight="bold" /></div>
            <div class="info">
              <span class="name">{t("extensions.library.removedSources")}</span>
              <span class="meta">{t("extensions.library.removedSourcesCount", { count: removedLibraryCount })}</span>
            </div>
            <span class="local-badge">{t("extensions.library.migrationNeeded")}</span>
          </button>
        {/if}
        {#if showLocal}
          <button type="button" class="local-row" data-tour="local-source" onclick={() => libraryTarget = { extensionId: '__local__', extensionName: t('extensions.local.name'), iconUrl: '' }} title={t('extensions.local.open')}>
            <div class="local-icon">
              <HardDrives size={18} weight="bold" />
            </div>
            <div class="info">
              <span class="name">{t("extensions.local.name")}</span>
              <span class="meta">{t("extensions.local.meta", { count: Number(localMangaCount) })}</span>
            </div>
            <span class="local-badge">{t("extensions.local.builtIn")}</span>
          </button>
        {/if}
        {#each groups as { key: groupKey, base, primary, variants } (groupKey)}
          <ExtensionCard
            {base} {groupKey} {primary} {variants} {working} {anims}
            sources={sourcesByExtension[extensionRowID(primary.id)] ?? []}
            libraryCount={libraryCountByExtension[extensionRowID(primary.id)] ?? 0}
            {preferenceAssessments}
            {healthRecords}
            {checkingHealthIds}
            healthScanRunning={healthScanRunning}
            onCheckHealth={(extension) => void checkExtensionHealth(extension)}
            expanded={expanded.has(groupKey)}
            onToggle={toggleExpand}
            onMutate={mutate}
            onLibrary={(extensionId, extensionName, iconUrl) => libraryTarget = { extensionId: extensionRowID(extensionId), extensionName, iconUrl }}
            onSettings={(extensionId, extensionName, iconUrl) => settingsTarget = { extensionName, iconUrl, sources: sourcesByExtension[extensionRowID(extensionId)] ?? [] }}
          />
        {/each}
        {#if !showLocal && !showRemoved && groups.length === 0 && !browseLoading}
          <div class="empty" style="flex:1">{t("extensions.list.empty")}</div>
        {/if}
        {#if serverTab && browseLoading}
          <div class="more-row"><CircleNotch size={14} weight="light" class="anim-spin" style="color:var(--text-faint)" /></div>
        {:else if serverTab && browse.length > 0 && browse.length >= browseTotal}
          <div class="more-row more-end">{t("extensions.list.total", { count: browseTotal })}</div>
        {/if}
      </div>
    {/if}
  </div>
{/if}

{#if pendingUninstall}
  <div class="uninstall-safety-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && (pendingUninstall = null)}>
    <section class="uninstall-safety-dialog" role="dialog" aria-modal="true" aria-labelledby="uninstall-safety-title">
      <h2 id="uninstall-safety-title">{t("extensions.health.uninstallTitle")}</h2>
      <p>{t("extensions.health.uninstallBody", { count: pendingUninstall.count, name: pendingUninstall.extensionName })}</p>
      <div class="uninstall-safety-actions">
        <button onclick={() => pendingUninstall = null}>{t("common.cancel")}</button>
        <button class="uninstall-safety-review" onclick={reviewBeforeUninstall}>{t("extensions.health.reviewLibrary")}</button>
        <button class="uninstall-safety-confirm" onclick={confirmUninstallAnyway}>{t("extensions.health.uninstallAnyway")}</button>
      </div>
    </section>
  </div>
{/if}

{#if settingsTarget}
  <ExtensionSettingsPanel
    extensionName={settingsTarget.extensionName}
    iconUrl={settingsTarget.iconUrl}
    sources={settingsTarget.sources}
    onPreferencesLoaded={onPreferencesLoaded}
    onClose={() => settingsTarget = null}
  />
{/if}

<style>
  .uninstall-safety-backdrop { position: fixed; inset: 0; z-index: 120; display: flex; align-items: center; justify-content: center; padding: 24px; background: #0009; backdrop-filter: blur(5px); }
  .uninstall-safety-dialog { width: min(480px, 100%); padding: 20px; border: 1px solid var(--border-strong); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: 0 20px 70px #0008; }
  .uninstall-safety-dialog h2 { margin: 0 0 9px; color: var(--text-primary); font-family: var(--font-ui); font-size: var(--text-base); font-weight: var(--weight-medium); }
  .uninstall-safety-dialog p { margin: 0; color: var(--text-muted); font-size: var(--text-sm); line-height: 1.55; }
  .uninstall-safety-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; margin-top: 18px; }
  .uninstall-safety-actions button { padding: 7px 10px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); font-size: var(--text-xs); cursor: pointer; }
  .uninstall-safety-review { color: var(--accent-fg) !important; border-color: var(--accent-dim) !important; background: var(--accent-muted) !important; }
  .uninstall-safety-confirm { color: var(--color-error) !important; }
  .root { display: flex; flex-direction: column; height: 100%; overflow: hidden; }
  .list { flex: 1; overflow-y: auto; padding: 0 var(--sp-4) var(--sp-4); display: flex; flex-direction: column; gap: 1px; }
  .empty { display: flex; align-items: center; justify-content: center; flex: 1; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); }
  .more-row { display: flex; align-items: center; justify-content: center; padding: var(--sp-4) 0; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; color: var(--text-faint); }
  .more-end { opacity: 0.6; }
  .ext-panel { display: flex; flex-direction: column; gap: var(--sp-2); padding: var(--sp-3) var(--sp-6); flex-shrink: 0; border-bottom: 1px solid var(--border-dim); background: var(--bg-raised); opacity: 1; }
  .ext-panel-anim { animation: panelSlide 0.18s cubic-bezier(0.16,1,0.3,1) both; }
  .panel-header { display: flex; align-items: center; padding-bottom: var(--sp-1); }
  .panel-title-wrap { display: inline-flex; align-items: center; background: var(--bg-overlay); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); padding: 2px 8px; }
  .panel-title { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-muted); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .panel-error { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--color-error); letter-spacing: var(--tracking-wide); padding: 0 2px; }
  .ext-row { display: flex; gap: var(--sp-2); }
  .ext-input { flex: 1; background: var(--bg-base); border: 1px solid var(--border-strong); border-radius: var(--radius-md); padding: 6px var(--sp-3); color: var(--text-primary); font-size: var(--text-sm); outline: none; transition: border-color var(--t-base); }
  .ext-input:focus { border-color: var(--border-focus); }
  .ext-input:disabled { opacity: 0.5; }
  .ext-input.error { border-color: var(--color-error) !important; }
  .install-btn { display: flex; align-items: center; gap: var(--sp-1); font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 6px 14px; border-radius: var(--radius-md); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); cursor: pointer; flex-shrink: 0; transition: filter var(--t-base), opacity var(--t-base); white-space: nowrap; }
  .install-btn:hover:not(:disabled) { filter: brightness(1.15); }
  .install-btn:disabled { opacity: 0.5; cursor: default; }
  .install-btn.success { background: rgba(107,143,107,0.2); border-color: var(--accent-fg); color: var(--accent-fg); }
  .repo-loading { display: flex; align-items: center; justify-content: center; padding: var(--sp-2); }
  .repo-empty { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); padding: var(--sp-1) 2px; }
  .panel-hint { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); line-height: 1.5; margin: -2px 0 var(--sp-2); }
  .repo-list { display: flex; flex-direction: column; gap: 2px; margin-bottom: var(--sp-2); }
  .repo-row { display: flex; align-items: center; gap: var(--sp-2); padding: 6px var(--sp-3); border-radius: var(--radius-md); background: var(--bg-base); border: 1px solid var(--border-dim); }
  .repo-url { flex: 1; font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: var(--tracking-wide); }
  .repo-remove { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: var(--radius-sm); color: var(--text-faint); flex-shrink: 0; transition: color var(--t-base), background var(--t-base); }
  .repo-remove:hover:not(:disabled) { color: var(--color-error); background: var(--bg-overlay); }
  @keyframes panelSlide { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
  .local-row { display: flex; align-items: center; gap: var(--sp-3); padding: 8px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; transition: background var(--t-fast), border-color var(--t-fast); margin-bottom: 1px; width: 100%; text-align: left; background: none; font: inherit; cursor: pointer; }
  .local-icon { width: 32px; height: 32px; border-radius: var(--radius-md); background: var(--accent-muted); border: 1px solid var(--accent-dim); display: flex; align-items: center; justify-content: center; color: var(--accent-fg); flex-shrink: 0; }
  .info { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
  .name { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .local-badge { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); text-transform: uppercase; padding: 3px 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-dim); color: var(--text-faint); flex-shrink: 0; }
</style>
