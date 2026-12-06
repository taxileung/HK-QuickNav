(() => {
  const nav = window.HKQuickNav;
  const appShell = document.querySelector(".app-shell");
  const tabSearch = document.querySelector("#tab-search");
  const tabStands = document.querySelector("#tab-stands");
  const panelSearch = document.querySelector("#panel-search");
  const panelStands = document.querySelector("#panel-stands");
  const colorButtons = [...document.querySelectorAll(".taxi-color-button")];
  const locateButton = document.querySelector("#stands-locate-button");
  const crossToggle = document.querySelector("#stands-cross-toggle");
  const queryInput = document.querySelector("#stands-query-input");
  const standsStatus = document.querySelector("#stands-status");
  const standsList = document.querySelector("#stands-list");
  const standsRows = document.querySelector("#stands-rows");
  const moreButton = document.querySelector("#stands-more-button");

  if (!nav || !appShell || !tabSearch || !tabStands || !panelSearch || !panelStands || !standsList || !standsRows) {
    return;
  }

  const STORAGE_KEY_TAXI_COLOR = "hkqn.taxiColor";
  const STORAGE_KEY_ETA_CACHE = "hkqn.tdasEtaCache";
  const STORAGE_KEY_TDAS_LAST_OK = "hkqn.tdasLastOkAt";
  const STORAGE_KEY_TDAS_COOLDOWN = "hkqn.tdasCooldownUntil";
  const STORAGE_KEY_TDAS_FAIL_STREAK = "hkqn.tdasFailStreak";
  const TDAS_ROUTE_API_URL = "https://tdas-api.hkemobility.gov.hk/tdas/api/route";
  const TDAS_TIMEOUT_MS = 8000;
  const TDAS_BUFFER_METERS = 250;
  const TDAS_BATCH_SIZE = 5;
  const TDAS_CONCURRENCY = 1;
  const TDAS_REQUEST_GAP_MS = 300;
  const TDAS_RETRY_BACKOFF_MS = 900;
  const TDAS_COOLDOWN_MS = 20000;
  const TDAS_RECENT_OK_WINDOW_MS = 600000;
  const TDAS_FAIL_FAST_NETWORK_ERRORS = 2;
  const TDAS_CACHE_TTL_MS = 300000;
  const TDAS_CACHE_MAX_ENTRIES = 200;
  const ETA_GRID_DEGREES = 0.001;
  const FILTER_ETA_DEBOUNCE_MS = 450;
  const NEARBY_ARRIVED_METERS = 60;
  const INITIAL_VISIBLE_COUNT = 5;
  const PAGE_SIZE_INCREMENT = 5;
  const GEOLOCATION_OPTIONS = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 30000,
  };
  const HK_CENTER_LAT = 22.3193;
  const HK_CENTER_LNG = 114.1694;
  const HK_MAX_RADIUS_METERS = 60000;
  const EARTH_RADIUS_METERS = 6371000;
  const DEG_TO_RAD = Math.PI / 180;

  const VERIFIED_STAND_CUSTOM_LINKS = {
    318: "坑口地鐵綠的站",
    424: "荃灣地鐵綠的站",
    118: "順利邨綠的站",
    304: "東壩的士站、涼亭、公廁",
  };

  const SHORT_HOURS_MAP = {
    "每日晚上十時至翌日早上七時": "22:00–07:00",
    "星期六及星期日午夜十二時至上午5時": "六日 00:00–05:00",
    "每日早上七時至早上十時": "07:00–10:00",
    "每日早上七時至晚上七時": "07:00–19:00",
    "每日中午十二時至翌日早上六時": "12:00–06:00",
    "每日早上七時至十時; 下午四時至七時": "07:00–10:00, 16:00–19:00",
    "每日晚上11時至翌日上午6時30分": "23:00–06:30",
    "晚上11時至翌日上午6時30分": "23:00–06:30",
  };

  const STAND_TYPE_LABELS = {
    urban: "市區",
    nt: "新界",
    lantau: "大嶼山",
    both: "紅+綠",
    cross: "過海",
    urban_cross: "市區/過海",
  };

  const SPECIAL_MARK_BY_TYPE = {
    both: { text: "紅+綠", className: "is-both" },
    cross: { text: "過海", className: "is-cross" },
    urban_cross: { text: "市區/過海", className: "is-urban_cross" },
  };

  const TAXI_COLOR_ALLOWED_TYPES = {
    red: new Set(["urban", "both", "cross", "urban_cross"]),
    green: new Set(["nt", "both"]),
    blue: new Set(["lantau"]),
  };

  const CROSS_HARBOUR_TYPES = new Set(["cross", "urban_cross"]);

  const REGION_LABELS = {
    H: "港島",
    K: "九龍",
    N: "新界",
  };

  const stands = buildNormalizedStands();
  const etaCache = loadPersistedEtaCache();

  let activeTab = "search";
  let hasAutoLocated = false;
  let savedSearchDestination = null;
  let selectedStandId = null;
  let selectedStandDestination = null;

  let taxiColor = loadSavedTaxiColor();
  let crossOnly = false;
  let keywordQuery = "";
  let isComposingKeyword = false;
  let filterEtaTimer = null;
  let visibleLimit = INITIAL_VISIBLE_COUNT;

  let userLocation = null;
  let isOutsideHK = false;
  let isLocating = false;
  let locationErrorMessage = "";
  let isEtaLoading = false;
  let etaErrorState = "";
  let cooldownNoticeSeconds = Math.ceil(TDAS_COOLDOWN_MS / 1000);
  let activeEtaRunId = 0;
  let activeEtaController = null;
  let globalNextDispatchAt = 0;

  syncColorButtons();
  syncCrossToggle();
  syncLocateButton();
  renderStandsView();

  tabSearch.addEventListener("click", () => {
    switchTab("search");
  });

  tabStands.addEventListener("click", () => {
    switchTab("stands");
  });

  [tabSearch, tabStands].forEach((tabButton) => {
    tabButton.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const nextTab = activeTab === "search" ? "stands" : "search";
        switchTab(nextTab);
        (nextTab === "search" ? tabSearch : tabStands).focus();
      }
    });
  });

  colorButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextColor = button.dataset.taxiColor || "red";
      if (!Object.prototype.hasOwnProperty.call(TAXI_COLOR_ALLOWED_TYPES, nextColor)) {
        return;
      }

      taxiColor = nextColor;
      crossOnly = false;
      saveTaxiColor(nextColor);
      visibleLimit = INITIAL_VISIBLE_COUNT;
      syncColorButtons();
      syncCrossToggle();
      onFilterCriteriaChanged();
    });
  });

  crossToggle?.addEventListener("click", () => {
    if (taxiColor !== "red") {
      return;
    }

    crossOnly = !crossOnly;
    visibleLimit = INITIAL_VISIBLE_COUNT;
    syncCrossToggle();
    onFilterCriteriaChanged();
  });

  queryInput?.addEventListener("compositionstart", () => {
    isComposingKeyword = true;
  });

  queryInput?.addEventListener("compositionend", () => {
    isComposingKeyword = false;
    handleKeywordChange();
  });

  queryInput?.addEventListener("input", (event) => {
    if (isComposingKeyword || event.isComposing) {
      return;
    }

    handleKeywordChange();
  });

  locateButton?.addEventListener("click", () => {
    requestUserLocation();
  });

  moreButton?.addEventListener("click", () => {
    clearFilterEtaTimer();
    visibleLimit += PAGE_SIZE_INCREMENT;
    if (userLocation && !isOutsideHK && !isEtaBlocked() && !isEtaLoading) {
      const viewState = buildViewState();
      const batch = pickUncachedInVisibleWindow(viewState.entries, userLocation, visibleLimit);
      if (batch.length) {
        runEtaBatch(batch, userLocation);
        return;
      }
    }
    renderStandsView();
  });

  function isValidHkCoord(lat, lng) {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= 22.1 &&
      lat <= 22.6 &&
      lng >= 113.8 &&
      lng <= 114.5
    );
  }

  function normalizeAliases(rawAliases) {
    const source = Array.isArray(rawAliases)
      ? rawAliases
      : typeof rawAliases === "string"
        ? rawAliases.split(/[,，、/]+/)
        : [];
    const seen = new Set();
    const result = [];
    for (const item of source) {
      const text = nav.cleanText(item);
      if (text && !seen.has(text)) {
        seen.add(text);
        result.push(text);
      }
    }
    return result;
  }

  function normalizeStandMark(entry) {
    if (typeof entry === "string") {
      return { status: "dead", note: nav.cleanText(entry), aliases: [], lat: null, lng: null };
    }
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const note = nav.cleanText(entry.note);
    const aliases = normalizeAliases(entry.aliases);
    const latNum = entry.lat === undefined || entry.lat === null ? NaN : Number(entry.lat);
    const lngNum = entry.lng === undefined || entry.lng === null ? NaN : Number(entry.lng);
    const hasCoords = isValidHkCoord(latNum, lngNum);
    const lat = hasCoords ? latNum : null;
    const lng = hasCoords ? lngNum : null;

    if (
      entry.status === "dead" ||
      entry.status === "dead_red" ||
      entry.status === "dead_green" ||
      entry.status === "missing"
    ) {
      return { status: entry.status, note, aliases, lat, lng };
    }
    if ((entry.status === "normal" || !entry.status) && (note || aliases.length || hasCoords)) {
      return { status: "normal", note, aliases, lat, lng };
    }
    return null;
  }

  function pushStandRecord(item, mark, customMap, seenIds, list) {
    const id = Number(item?.id);
    const name = nav.cleanText(item?.n);
    const district = nav.cleanText(item?.d);
    const type = nav.cleanText(item?.t);
    const typeLabel = STAND_TYPE_LABELS[type];
    if (!Number.isInteger(id) || id <= 0 || seenIds.has(id) || !name || !district || !typeLabel) {
      return;
    }

    if (mark?.status === "missing") {
      seenIds.add(id);
      return;
    }

    let lat = Number(item?.lat);
    let lng = Number(item?.lng);
    let verified = false;
    let videoUrl = "";
    const linkedSearchTerms = [];

    const linkedName = VERIFIED_STAND_CUSTOM_LINKS[id];
    const linkedPlace = linkedName ? customMap.get(nav.cleanText(linkedName)) : null;
    if (linkedPlace && nav.isValidCoordinate(linkedPlace.latitude, linkedPlace.longitude)) {
      lat = linkedPlace.latitude;
      lng = linkedPlace.longitude;
      verified = true;
      videoUrl = nav.normalizeVideoUrl(linkedPlace.videoUrl);
      linkedSearchTerms.push(
        linkedPlace.name,
        ...(Array.isArray(linkedPlace.aliases) ? linkedPlace.aliases : []),
        linkedPlace.note,
      );
    }

    if (mark && mark.lat !== null && mark.lng !== null && isValidHkCoord(mark.lat, mark.lng)) {
      lat = mark.lat;
      lng = mark.lng;
    }

    if (!nav.isValidCoordinate(lat, lng)) {
      return;
    }

    seenIds.add(id);
    const region = nav.cleanText(item?.r);
    const regionLabel = REGION_LABELS[region] || "";
    const crossRegionLabel = CROSS_HARBOUR_TYPES.has(type) && (region === "H" || region === "K") ? regionLabel : "";
    const nameEn = nav.cleanText(item?.e);
    const hours = nav.cleanText(item?.h);
    const shortHours = SHORT_HOURS_MAP[hours] || hours;

    let deadStatus = "";
    if (mark?.status === "dead") {
      deadStatus = "dead";
    } else if (mark?.status === "dead_red") {
      deadStatus = type === "both" ? "dead_red" : "dead";
    } else if (mark?.status === "dead_green") {
      deadStatus = type === "both" ? "dead_green" : "dead";
    }

    const deadSearchTerms =
      deadStatus === "dead_red"
        ? "死站 紅的死站 紅死站"
        : deadStatus === "dead_green"
          ? "死站 綠的死站 綠死站"
          : deadStatus === "dead"
            ? "死站"
            : "";

    const standNote = mark?.note || "";
    const aliases = mark?.aliases || [];

    list.push({
      id,
      region,
      regionLabel,
      crossRegionLabel,
      district,
      name,
      nameEn,
      type,
      typeLabel,
      lat,
      lng,
      hours,
      shortHours,
      verified,
      videoUrl,
      deadStatus,
      isDead: Boolean(deadStatus),
      standNote,
      aliases,
      searchNorm: nav.normalizeRelaxedSearchText(
        [
          name,
          nameEn,
          regionLabel,
          district,
          typeLabel,
          hours,
          shortHours,
          deadSearchTerms,
          standNote,
          ...aliases,
          ...linkedSearchTerms,
        ]
          .map(nav.cleanText)
          .filter(Boolean)
          .join(" "),
      ),
    });
  }

  function buildNormalizedStands() {
    const rawStands = typeof TAXI_STANDS !== "undefined" && Array.isArray(TAXI_STANDS) ? TAXI_STANDS : [];
    const rawMarks = typeof STAND_MARKS !== "undefined" && STAND_MARKS && typeof STAND_MARKS === "object" ? STAND_MARKS : {};
    const rawCustomStands =
      typeof CUSTOM_TAXI_STANDS !== "undefined" && Array.isArray(CUSTOM_TAXI_STANDS) ? CUSTOM_TAXI_STANDS : [];
    const customMap = buildCustomPlaceNameMap();
    const seenIds = new Set();
    const list = [];

    for (const item of rawStands) {
      const id = Number(item?.id);
      const mark = Number.isInteger(id) && Object.prototype.hasOwnProperty.call(rawMarks, id)
        ? normalizeStandMark(rawMarks[id])
        : null;
      pushStandRecord(item, mark, customMap, seenIds, list);
    }

    for (const item of rawCustomStands) {
      const id = Number(item?.id);
      const inlineMark = normalizeStandMark(item);
      const overrideMark = Number.isInteger(id) && Object.prototype.hasOwnProperty.call(rawMarks, id)
        ? normalizeStandMark(rawMarks[id])
        : null;
      pushStandRecord(item, overrideMark || inlineMark, customMap, seenIds, list);
    }

    return list;
  }

  function buildCustomPlaceNameMap() {
    const map = new Map();
    const rawCustom = typeof CUSTOM_PLACES !== "undefined" && Array.isArray(CUSTOM_PLACES) ? CUSTOM_PLACES : [];
    for (const item of rawCustom) {
      const key = nav.cleanText(item?.name);
      if (key) {
        map.set(key, item);
      }
    }
    return map;
  }

  function loadSavedTaxiColor() {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY_TAXI_COLOR);
      return stored && Object.prototype.hasOwnProperty.call(TAXI_COLOR_ALLOWED_TYPES, stored) ? stored : "red";
    } catch (error) {
      return "red";
    }
  }

  function saveTaxiColor(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY_TAXI_COLOR, value);
    } catch (error) {
      // Ignore storage errors in private browsing or restricted contexts.
    }
  }

  function switchTab(targetTab) {
    if (targetTab === activeTab) {
      return;
    }

    if (targetTab === "stands") {
      savedSearchDestination = nav.getReadyDestination();
      activeTab = "stands";
      tabSearch.classList.remove("is-active");
      tabSearch.setAttribute("aria-selected", "false");
      tabSearch.setAttribute("tabindex", "-1");
      tabStands.classList.add("is-active");
      tabStands.setAttribute("aria-selected", "true");
      tabStands.removeAttribute("tabindex");
      panelSearch.hidden = true;
      panelStands.hidden = false;
      appShell.classList.add("is-stands-mode");

      if (selectedStandDestination) {
        nav.setReadyDestination(selectedStandDestination, "");
      } else {
        nav.resetState();
      }
      if (!hasAutoLocated) {
        hasAutoLocated = true;
        requestUserLocation();
        return;
      }
      renderStandsView();
      return;
    }

    activeTab = "search";
    tabStands.classList.remove("is-active");
    tabStands.setAttribute("aria-selected", "false");
    tabStands.setAttribute("tabindex", "-1");
    tabSearch.classList.add("is-active");
    tabSearch.setAttribute("aria-selected", "true");
    tabSearch.removeAttribute("tabindex");
    panelStands.hidden = true;
    panelSearch.hidden = false;
    appShell.classList.remove("is-stands-mode");

    if (savedSearchDestination) {
      nav.setReadyDestination(savedSearchDestination, "");
    } else {
      nav.resetState();
    }
  }

  function syncColorButtons() {
    colorButtons.forEach((button) => {
      const isActive = button.dataset.taxiColor === taxiColor;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function syncCrossToggle() {
    if (!crossToggle) {
      return;
    }

    const canFilterCross = taxiColor === "red";
    const isActive = canFilterCross && crossOnly;
    crossToggle.hidden = !canFilterCross;
    crossToggle.classList.toggle("is-active", isActive);
    crossToggle.setAttribute("aria-pressed", isActive ? "true" : "false");
  }

  function syncLocateButton() {
    if (!locateButton) {
      return;
    }

    locateButton.disabled = isLocating || isEtaLoading;
    if (isLocating) {
      locateButton.textContent = "定位中...";
    } else if (isEtaLoading) {
      locateButton.textContent = "計算車程中...";
    } else {
      locateButton.textContent = "定位更新";
    }
  }

  function clearFilterEtaTimer() {
    if (filterEtaTimer) {
      window.clearTimeout(filterEtaTimer);
      filterEtaTimer = null;
    }
  }

  function scheduleEtaFetch() {
    clearFilterEtaTimer();
    if (!userLocation || isOutsideHK) {
      return;
    }

    filterEtaTimer = window.setTimeout(() => {
      filterEtaTimer = null;
      if (!userLocation || isOutsideHK) {
        return;
      }
      const viewState = buildViewState();
      const batch = pickUncachedInVisibleWindow(viewState.entries, userLocation, INITIAL_VISIBLE_COUNT);
      if (batch.length) {
        runEtaBatch(batch, userLocation);
      } else {
        renderStandsView();
      }
    }, FILTER_ETA_DEBOUNCE_MS);
  }

  function handleKeywordChange() {
    const nextQuery = queryInput ? queryInput.value.trim() : "";
    if (nextQuery === keywordQuery) {
      return;
    }

    keywordQuery = nextQuery;
    visibleLimit = INITIAL_VISIBLE_COUNT;
    clearFilterEtaTimer();
    cancelActiveEtaRun();
    etaErrorState = "";

    if (userLocation && !isOutsideHK) {
      const viewState = buildViewState();
      const batch = pickUncachedInVisibleWindow(viewState.entries, userLocation, INITIAL_VISIBLE_COUNT);
      if (batch.length) {
        scheduleEtaFetch();
      }
    }
    renderStandsView();
  }

  function onFilterCriteriaChanged() {
    clearFilterEtaTimer();
    cancelActiveEtaRun();
    etaErrorState = "";

    if (userLocation && !isOutsideHK) {
      const viewState = buildViewState();
      const batch = pickUncachedInVisibleWindow(viewState.entries, userLocation, INITIAL_VISIBLE_COUNT);
      if (batch.length) {
        scheduleEtaFetch();
      }
    }
    renderStandsView();
  }

  function requestUserLocation() {
    if (isLocating || isEtaLoading) {
      return;
    }

    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      locationErrorMessage = "此瀏覽器不支援定位，可於下方輸入站名或街名搜尋。";
      syncLocateButton();
      renderStandsView();
      return;
    }

    clearFilterEtaTimer();
    cancelActiveEtaRun();
    isLocating = true;
    locationErrorMessage = "";
    etaErrorState = "";
    syncLocateButton();
    renderStandsView();

    navigator.geolocation.getCurrentPosition(
      (position) => {
        isLocating = false;
        syncLocateButton();

        const lat = Number(position?.coords?.latitude);
        const lng = Number(position?.coords?.longitude);
        if (!nav.isValidCoordinate(lat, lng)) {
          locationErrorMessage = "未能讀取有效定位座標，請再按「定位更新」或輸入站名搜尋。";
          renderStandsView();
          return;
        }

        userLocation = { lat, lng };
        visibleLimit = INITIAL_VISIBLE_COUNT;
        isOutsideHK = calculateHaversineMeters(lat, lng, HK_CENTER_LAT, HK_CENTER_LNG) > HK_MAX_RADIUS_METERS;
        if (isOutsideHK) {
          renderStandsView();
          return;
        }

        const viewState = buildViewState();
        const batch = pickUncachedInVisibleWindow(viewState.entries, userLocation, INITIAL_VISIBLE_COUNT);
        if (batch.length) {
          runEtaBatch(batch, userLocation);
        } else {
          renderStandsView();
        }
      },
      (error) => {
        isLocating = false;
        syncLocateButton();

        if (error?.code === 1) {
          locationErrorMessage = "未能取得位置權限，請允許定位或輸入站名搜尋。";
        } else if (error?.code === 2) {
          locationErrorMessage = "暫時未能偵測目前位置，請稍後再試或輸入站名搜尋。";
        } else if (error?.code === 3) {
          locationErrorMessage = "定位逾時，請再按「定位更新」或輸入站名搜尋。";
        } else {
          locationErrorMessage = "未能取得目前位置，請稍後再試或輸入站名搜尋。";
        }

        renderStandsView();
      },
      GEOLOCATION_OPTIONS,
    );
  }

  function getFilteredStands() {
    const colorSet = TAXI_COLOR_ALLOWED_TYPES[taxiColor] || TAXI_COLOR_ALLOWED_TYPES.red;
    const onlyCross = taxiColor === "red" && crossOnly;
    const queryTokens = keywordQuery
      ? keywordQuery.split(/\s+/).map(nav.normalizeRelaxedSearchText).filter(Boolean)
      : [];

    return stands.filter((stand) => {
      if (!colorSet.has(stand.type)) {
        return false;
      }
      if (onlyCross && !CROSS_HARBOUR_TYPES.has(stand.type)) {
        return false;
      }
      if (queryTokens.length && !queryTokens.every((token) => stand.searchNorm.includes(token))) {
        return false;
      }
      return true;
    });
  }

  function compareByEtaThenDistance(first, second) {
    if (first.etaEntry.etaMinutes !== second.etaEntry.etaMinutes) {
      return first.etaEntry.etaMinutes - second.etaEntry.etaMinutes;
    }
    const firstDist = Number.isFinite(first.etaEntry.distM) ? first.etaEntry.distM : first.straightMeters;
    const secondDist = Number.isFinite(second.etaEntry.distM) ? second.etaEntry.distM : second.straightMeters;
    if (firstDist !== secondDist) {
      return firstDist - secondDist;
    }
    return first.straightMeters - second.straightMeters;
  }

  function buildViewState() {
    const filtered = getFilteredStands();
    const mapped = filtered.map((stand) => {
      const straightMeters = userLocation
        ? calculateHaversineMeters(userLocation.lat, userLocation.lng, stand.lat, stand.lng)
        : null;
      const etaEntry = userLocation && !isOutsideHK ? getValidEtaEntry(userLocation, stand.id) : null;
      return {
        stand,
        straightMeters,
        etaEntry,
      };
    });

    if (!userLocation) {
      return {
        entries: mapped,
        useEtaMode: false,
        hasPartialUnavailable: false,
      };
    }

    const byStraight = [...mapped].sort((first, second) => first.straightMeters - second.straightMeters);
    const windowCount = Math.min(visibleLimit, byStraight.length);
    const windowSlice = byStraight.slice(0, windowCount);
    const allHaveTimedEta =
      windowSlice.length > 0 && windowSlice.every((entry) => Boolean(entry.etaEntry && !entry.etaEntry.unavailable));
    const allSettledInCache = windowSlice.length > 0 && windowSlice.every((entry) => Boolean(entry.etaEntry));
    const hasPartialUnavailable =
      !isOutsideHK && !isEtaLoading && !filterEtaTimer && !etaErrorState && allSettledInCache && !allHaveTimedEta;
    const useEtaMode = !isOutsideHK && !isEtaLoading && !filterEtaTimer && !etaErrorState && allHaveTimedEta;

    if (!useEtaMode) {
      return {
        entries: byStraight,
        useEtaMode: false,
        hasPartialUnavailable,
      };
    }

    const sortedWindow = [...windowSlice].sort(compareByEtaThenDistance);
    return {
      entries: [...sortedWindow, ...byStraight.slice(windowCount)],
      useEtaMode: true,
      hasPartialUnavailable: false,
    };
  }

  function pickUncachedInVisibleWindow(sortedEntries, origin, windowSize) {
    return [...sortedEntries]
      .sort((first, second) => first.straightMeters - second.straightMeters)
      .slice(0, windowSize)
      .filter((entry) => !getValidEtaEntry(origin, entry.stand.id))
      .slice(0, TDAS_BATCH_SIZE);
  }

  function isEtaBlocked() {
    return (
      etaErrorState === "forbidden" ||
      etaErrorState === "offline" ||
      etaErrorState === "network" ||
      etaErrorState === "server" ||
      etaErrorState === "ratelimit" ||
      etaErrorState === "ratelimit_strict"
    );
  }

  function loadPersistedEtaCache() {
    const cache = new Map();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_ETA_CACHE);
      if (!raw) {
        return cache;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return cache;
      }
      const now = Date.now();
      for (const pair of parsed) {
        if (!Array.isArray(pair) || pair.length !== 2) {
          continue;
        }
        const [key, entry] = pair;
        if (
          typeof key !== "string" ||
          !entry ||
          typeof entry !== "object" ||
          !Number.isFinite(entry.fetchedAt) ||
          now - entry.fetchedAt > TDAS_CACHE_TTL_MS
        ) {
          continue;
        }
        cache.set(key, entry);
      }
      while (cache.size > TDAS_CACHE_MAX_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
      }
    } catch (error) {
      return new Map();
    }
    return cache;
  }

  function savePersistedEtaCache() {
    try {
      const now = Date.now();
      for (const [key, entry] of etaCache.entries()) {
        if (!entry || !Number.isFinite(entry.fetchedAt) || now - entry.fetchedAt > TDAS_CACHE_TTL_MS) {
          etaCache.delete(key);
        }
      }
      window.localStorage.setItem(STORAGE_KEY_ETA_CACHE, JSON.stringify([...etaCache.entries()]));
    } catch (error) {
      // Ignore storage errors in private browsing or restricted contexts.
    }
  }

  function hasRecentTdasSuccess() {
    try {
      const lastOkAt = Number(window.localStorage.getItem(STORAGE_KEY_TDAS_LAST_OK) || "0");
      const now = Date.now();
      return Number.isFinite(lastOkAt) && lastOkAt > 0 && now >= lastOkAt && now - lastOkAt <= TDAS_RECENT_OK_WINDOW_MS;
    } catch (error) {
      return false;
    }
  }

  function markTdasSuccess() {
    try {
      window.localStorage.setItem(STORAGE_KEY_TDAS_LAST_OK, String(Date.now()));
      window.localStorage.removeItem(STORAGE_KEY_TDAS_COOLDOWN);
      window.localStorage.removeItem(STORAGE_KEY_TDAS_FAIL_STREAK);
    } catch (error) {
      // Ignore storage errors.
    }
  }

  function recordTdasFailure(isExplicit429) {
    try {
      const prev = Number(window.localStorage.getItem(STORAGE_KEY_TDAS_FAIL_STREAK) || "0");
      const nextStreak = Number.isFinite(prev) ? prev + 1 : 1;
      window.localStorage.setItem(STORAGE_KEY_TDAS_FAIL_STREAK, String(nextStreak));
      if (!isExplicit429 && nextStreak >= 3) {
        window.localStorage.removeItem(STORAGE_KEY_TDAS_LAST_OK);
      }
      return nextStreak;
    } catch (error) {
      return 1;
    }
  }

  function resolveTdasFailureState(rateLimitHit, countTowardStreak) {
    if (rateLimitHit) {
      return "ratelimit_strict";
    }
    const hadRecentSuccess = hasRecentTdasSuccess();
    if (!countTowardStreak) {
      return hadRecentSuccess ? "ratelimit" : "network";
    }
    const streak = recordTdasFailure(false);
    return hadRecentSuccess && streak < 3 ? "ratelimit" : "network";
  }

  function getCooldownRemainingMs() {
    try {
      const until = Number(window.localStorage.getItem(STORAGE_KEY_TDAS_COOLDOWN) || "0");
      if (!Number.isFinite(until) || until <= Date.now()) {
        window.localStorage.removeItem(STORAGE_KEY_TDAS_COOLDOWN);
        return 0;
      }
      const remaining = until - Date.now();
      cooldownNoticeSeconds = Math.max(1, Math.ceil(remaining / 1000));
      return remaining;
    } catch (error) {
      return 0;
    }
  }

  function setTdasCooldown() {
    cooldownNoticeSeconds = Math.ceil(TDAS_COOLDOWN_MS / 1000);
    try {
      window.localStorage.setItem(STORAGE_KEY_TDAS_COOLDOWN, String(Date.now() + TDAS_COOLDOWN_MS));
    } catch (error) {
      // Ignore storage errors.
    }
  }

  function getEtaCacheKey(origin, standId) {
    const gridLat = Math.round(origin.lat / ETA_GRID_DEGREES);
    const gridLng = Math.round(origin.lng / ETA_GRID_DEGREES);
    return `${gridLat},${gridLng}|${standId}`;
  }

  function getValidEtaEntry(origin, standId) {
    const key = getEtaCacheKey(origin, standId);
    const cached = etaCache.get(key);
    if (!cached) {
      return null;
    }

    if (Date.now() - cached.fetchedAt > TDAS_CACHE_TTL_MS) {
      etaCache.delete(key);
      savePersistedEtaCache();
      return null;
    }

    etaCache.delete(key);
    etaCache.set(key, cached);
    return cached;
  }

  function setEtaCacheEntry(origin, standId, value) {
    const key = getEtaCacheKey(origin, standId);
    if (etaCache.has(key)) {
      etaCache.delete(key);
    } else if (etaCache.size >= TDAS_CACHE_MAX_ENTRIES) {
      const oldestKey = etaCache.keys().next().value;
      etaCache.delete(oldestKey);
    }

    etaCache.set(key, value);
    savePersistedEtaCache();
  }

  function delayWithAbort(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const abortError = new Error("Aborted");
        abortError.name = "AbortError";
        reject(abortError);
        return;
      }

      const onAbort = () => {
        window.clearTimeout(timerId);
        const abortError = new Error("Aborted");
        abortError.name = "AbortError";
        reject(abortError);
      };

      const timerId = window.setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);

      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  function isTransientEtaError(error) {
    return error?.name === "TypeError" || error?.status === 429;
  }

  function cancelActiveEtaRun() {
    activeEtaRunId += 1;
    if (activeEtaController) {
      activeEtaController.abort();
      activeEtaController = null;
    }
    isEtaLoading = false;
    syncLocateButton();
  }

  async function runEtaBatch(entries, origin) {
    cancelActiveEtaRun();
    const runId = activeEtaRunId;
    const controller = new AbortController();
    activeEtaController = controller;

    if (navigator.onLine === false) {
      activeEtaController = null;
      etaErrorState = "offline";
      syncLocateButton();
      renderStandsView();
      return;
    }

    const networkQueue = [];
    for (const entry of entries) {
      if (entry.straightMeters <= NEARBY_ARRIVED_METERS) {
        setEtaCacheEntry(origin, entry.stand.id, {
          arrived: true,
          etaMinutes: 0,
          distM: Math.round(entry.straightMeters),
          tunnel: "",
          fetchedAt: Date.now(),
        });
      } else {
        networkQueue.push(entry);
      }
    }

    if (!networkQueue.length) {
      activeEtaController = null;
      syncLocateButton();
      renderStandsView();
      return;
    }

    if (getCooldownRemainingMs() > 0) {
      activeEtaController = null;
      etaErrorState = resolveTdasFailureState(false, false);
      syncLocateButton();
      renderStandsView();
      return;
    }

    isEtaLoading = true;
    etaErrorState = "";
    syncLocateButton();
    renderStandsView();

    let nextIndex = 0;
    let successCount = 0;
    let timeoutCount = 0;
    let networkErrorCount = 0;
    let httpErrorCount = 0;
    let rateLimitHit = false;
    let batchRetryUsed = false;
    let fatalError = "";

    async function waitForRequestSlot() {
      const now = Date.now();
      const scheduledAt = Math.max(now, globalNextDispatchAt);
      globalNextDispatchAt = scheduledAt + TDAS_REQUEST_GAP_MS;
      const waitMs = scheduledAt - now;
      if (waitMs > 0) {
        await delayWithAbort(waitMs, controller.signal);
      }
    }

    const workerCount = Math.min(TDAS_CONCURRENCY, networkQueue.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (nextIndex < networkQueue.length && !controller.signal.aborted && runId === activeEtaRunId) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        const { stand } = networkQueue[currentIndex];

        try {
          await waitForRequestSlot();
          let result;
          try {
            result = await fetchTdasRouteEta(origin, stand, controller.signal);
          } catch (firstError) {
            if (
              batchRetryUsed ||
              runId !== activeEtaRunId ||
              firstError?.name === "AbortError" ||
              navigator.onLine === false ||
              !isTransientEtaError(firstError)
            ) {
              throw firstError;
            }
            batchRetryUsed = true;
            await delayWithAbort(TDAS_RETRY_BACKOFF_MS, controller.signal);
            await waitForRequestSlot();
            result = await fetchTdasRouteEta(origin, stand, controller.signal);
          }

          if (runId !== activeEtaRunId || controller.signal.aborted) {
            return;
          }
          setEtaCacheEntry(origin, stand.id, {
            ...result,
            fetchedAt: Date.now(),
          });
          successCount += 1;
        } catch (error) {
          if (runId !== activeEtaRunId || error?.name === "AbortError") {
            return;
          }

          if (error?.status === 400) {
            setEtaCacheEntry(origin, stand.id, {
              unavailable: true,
              fetchedAt: Date.now(),
            });
            continue;
          }

          if (error?.status === 403) {
            fatalError = "forbidden";
            controller.abort();
            return;
          }

          if (error?.name === "TimeoutError") {
            timeoutCount += 1;
            continue;
          }

          if (navigator.onLine === false) {
            fatalError = "offline";
            controller.abort();
            return;
          }

          if (isTransientEtaError(error)) {
            networkErrorCount += 1;
            if (error?.status === 429) {
              rateLimitHit = true;
            }
            if (successCount === 0 && networkErrorCount >= TDAS_FAIL_FAST_NETWORK_ERRORS) {
              setTdasCooldown();
              fatalError = resolveTdasFailureState(rateLimitHit, true);
              controller.abort();
              return;
            }
            continue;
          }

          httpErrorCount += 1;
        }
      }
    });

    await Promise.all(workers);

    if (runId !== activeEtaRunId) {
      return;
    }

    activeEtaController = null;
    isEtaLoading = false;
    syncLocateButton();

    if (successCount > 0) {
      markTdasSuccess();
    }

    if (fatalError) {
      etaErrorState = fatalError;
    } else if (successCount === 0 && networkErrorCount > 0) {
      setTdasCooldown();
      etaErrorState = resolveTdasFailureState(rateLimitHit, true);
    } else if (successCount === 0 && httpErrorCount > 0) {
      setTdasCooldown();
      etaErrorState = "server";
    } else if (successCount === 0 && timeoutCount > 0) {
      etaErrorState = "timeout";
    } else {
      etaErrorState = "";
    }

    renderStandsView();
  }

  async function fetchTdasRouteEta(origin, stand, parentSignal) {
    const controller = new AbortController();
    let didTimeout = false;
    const timeoutId = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, TDAS_TIMEOUT_MS);

    const handleParentAbort = () => {
      controller.abort();
    };

    if (parentSignal?.aborted) {
      controller.abort();
    } else {
      parentSignal?.addEventListener("abort", handleParentAbort, { once: true });
    }

    try {
      const response = await fetch(TDAS_ROUTE_API_URL, {
        method: "POST",
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start: { lat: origin.lat, long: origin.lng, buffer: TDAS_BUFFER_METERS },
          end: { lat: stand.lat, long: stand.lng, buffer: TDAS_BUFFER_METERS },
          departIn: 0,
          lang: "tc",
          type: "ST",
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const httpError = new Error(`HTTP ${response.status}`);
        httpError.status = response.status;
        throw httpError;
      }

      const data = await response.json();
      const etaMinutes = parseTdasEtaMinutes(data?.eta);
      if (etaMinutes === null) {
        const parseError = new Error("Invalid TDAS ETA payload");
        parseError.status = 400;
        throw parseError;
      }

      const distM = Number.isFinite(Number(data?.distM)) ? Number(data.distM) : null;
      const tunnel = data?.cht ? "紅隧" : data?.wht ? "西隧" : data?.eht ? "東隧" : "";

      return {
        arrived: false,
        etaMinutes,
        distM,
        tunnel,
      };
    } catch (error) {
      if (didTimeout && !parentSignal?.aborted) {
        const timeoutError = new Error("TDAS request timed out");
        timeoutError.name = "TimeoutError";
        throw timeoutError;
      }
      throw error;
    } finally {
      window.clearTimeout(timeoutId);
      parentSignal?.removeEventListener("abort", handleParentAbort);
    }
  }

  function parseTdasEtaMinutes(value) {
    if (typeof value !== "string") {
      return null;
    }
    const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) {
      return null;
    }
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function formatDistance(meters) {
    if (!Number.isFinite(meters)) {
      return "";
    }
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(1)}km`;
  }

  function calculateHaversineMeters(lat1, lng1, lat2, lng2) {
    const dLat = (lat2 - lat1) * DEG_TO_RAD;
    const dLng = (lng2 - lng1) * DEG_TO_RAD;
    const sinHalfLat = Math.sin(dLat / 2);
    const sinHalfLng = Math.sin(dLng / 2);
    const a =
      sinHalfLat * sinHalfLat +
      Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * sinHalfLng * sinHalfLng;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
  }

  function selectStand(stand) {
    const result = nav.buildSuccessResult(stand.lat, stand.lng);
    if (!result.ok) {
      setStandsStatus("的士站座標無效，請選擇另一個站點。", "error");
      return;
    }

    selectedStandId = stand.id;
    const destination = {
      ...result,
      name: stand.name,
      videoUrl: stand.videoUrl || "",
    };
    selectedStandDestination = destination;
    nav.setReadyDestination(destination, `已選擇${stand.name}。`);
    renderStandsView();
  }

  function setStandsStatus(message, type = "") {
    if (!standsStatus) {
      return;
    }
    standsStatus.textContent = message;
    standsStatus.hidden = !message;
    standsStatus.className = "quiet-notice";
    if (type) {
      standsStatus.classList.add(`is-${type}`);
    }
  }

  function renderStandsView() {
    const shouldShowList = Boolean(userLocation || keywordQuery);
    if (!shouldShowList) {
      updateStatusMessage(false);
      standsRows.textContent = "";
      standsList.hidden = true;
      if (moreButton) {
        moreButton.hidden = true;
      }
      return;
    }

    standsList.hidden = false;
    const viewState = buildViewState();
    const totalCount = viewState.entries.length;
    const visibleEntries = viewState.entries.slice(0, visibleLimit);

    updateStatusMessage(viewState.hasPartialUnavailable);
    renderStandsRows(visibleEntries, viewState.useEtaMode);
    updateMoreButton(totalCount);
  }

  function updateStatusMessage(hasPartialUnavailable = false) {
    if (isLocating) {
      setStandsStatus("正在取得位置...");
      return;
    }

    if (locationErrorMessage) {
      setStandsStatus(locationErrorMessage, "error");
      return;
    }

    if (isOutsideHK) {
      setStandsStatus("目前位置在香港範圍以外，已按直線距離排列。");
      return;
    }

    if (isEtaLoading) {
      setStandsStatus("正在計算實時車程...");
      return;
    }

    if (etaErrorState === "forbidden") {
      setStandsStatus("暫未能取得實時車程（如正使用海外 VPN 請先關閉），已按直線距離排列。");
      return;
    }

    if (etaErrorState === "offline") {
      setStandsStatus("目前離線，已按直線距離排列。");
      return;
    }

    if (etaErrorState === "ratelimit_strict") {
      setStandsStatus(`更新太頻密，請稍候約 ${cooldownNoticeSeconds} 秒再按「定位更新」，已按直線距離排列。`);
      return;
    }

    if (etaErrorState === "ratelimit") {
      setStandsStatus(`更新太頻密，請稍候約 ${cooldownNoticeSeconds} 秒再按「定位更新」，暫以直線距離排列。`);
      return;
    }

    if (etaErrorState === "server") {
      setStandsStatus("實時車程服務暫時繁忙，請稍後再試，已按直線距離排列。");
      return;
    }

    if (etaErrorState === "network") {
      setStandsStatus("暫未能取得實時車程，請稍後再試（如正使用 VPN 請先關閉），已按直線距離排列。");
      return;
    }

    if (etaErrorState === "timeout") {
      setStandsStatus("實時車程回應較慢，已按直線距離排列。");
      return;
    }

    if (hasPartialUnavailable) {
      setStandsStatus("部分站點未能計算實時車程，已按直線距離排列。");
      return;
    }

    setStandsStatus("");
  }

  function renderStandsRows(entries, useEtaMode = false) {
    standsRows.textContent = "";
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "stands-empty";
      empty.textContent = "找不到符合的的士站。";
      standsRows.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const { stand, straightMeters, etaEntry } of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "stand-row";
      button.setAttribute("role", "listitem");

      const isSelected = selectedStandId === stand.id;
      if (isSelected) {
        button.classList.add("is-selected");
      }
      const isDeadForColor =
        stand.deadStatus === "dead" ||
        (stand.deadStatus === "dead_red" && taxiColor === "red") ||
        (stand.deadStatus === "dead_green" && taxiColor === "green");
      if (isDeadForColor) {
        button.classList.add("is-dead");
      }
      button.setAttribute("aria-pressed", isSelected ? "true" : "false");
      button.addEventListener("click", () => {
        selectStand(stand);
      });

      const left = document.createElement("span");
      left.className = "stand-left";

      const titleLine = document.createElement("span");
      titleLine.className = "stand-title-line";

      const nameSpan = document.createElement("span");
      nameSpan.className = "stand-name";
      nameSpan.textContent = stand.name;
      titleLine.append(nameSpan);

      const ariaParts = [stand.name];

      const specialMark = SPECIAL_MARK_BY_TYPE[stand.type];
      if (specialMark) {
        const markSpan = document.createElement("span");
        markSpan.className = `stand-mark ${specialMark.className}`;
        markSpan.textContent = specialMark.text;
        titleLine.append(markSpan);
        ariaParts.push(specialMark.text);
      }

      if (stand.deadStatus) {
        const deadSpan = document.createElement("span");
        const deadClass =
          stand.deadStatus === "dead_red"
            ? "stand-mark is-dead is-dead-red"
            : stand.deadStatus === "dead_green"
              ? "stand-mark is-dead is-dead-green"
              : "stand-mark is-dead";
        const deadLabel =
          stand.deadStatus === "dead_red"
            ? "紅的死站"
            : stand.deadStatus === "dead_green"
              ? "綠的死站"
              : "死站";
        deadSpan.className = deadClass;
        deadSpan.textContent = deadLabel;
        titleLine.append(deadSpan);
        ariaParts.push(deadLabel);
      }

      left.append(titleLine);

      if (Array.isArray(stand.aliases) && stand.aliases.length) {
        const aliasSpan = document.createElement("span");
        aliasSpan.className = "stand-aliases";
        aliasSpan.textContent = `別名：${stand.aliases.join("、")}`;
        left.append(aliasSpan);
        ariaParts.push(aliasSpan.textContent);
      }

      const hasTimedEta = Boolean(
        useEtaMode && userLocation && Number.isFinite(straightMeters) && etaEntry && !etaEntry.unavailable,
      );
      const subParts = [];
      if (stand.crossRegionLabel) {
        subParts.push(stand.crossRegionLabel);
      }
      if (hasTimedEta) {
        if (etaEntry.arrived) {
          subParts.push(formatDistance(straightMeters));
        } else {
          subParts.push(
            Number.isFinite(etaEntry.distM) ? formatDistance(etaEntry.distM) : formatDistance(straightMeters),
          );
          if (etaEntry.tunnel) {
            subParts.push(etaEntry.tunnel);
          }
        }
      }
      if (stand.shortHours) {
        subParts.push(stand.shortHours);
      }
      if (stand.standNote) {
        subParts.push(stand.standNote);
      }

      if (subParts.length) {
        const subSpan = document.createElement("span");
        subSpan.className = "stand-sub";
        subSpan.textContent = subParts.join(" · ");
        left.append(subSpan);
        ariaParts.push(subSpan.textContent);
      }

      button.append(left);

      if (userLocation && Number.isFinite(straightMeters)) {
        const right = document.createElement("span");
        right.className = "stand-right";
        const etaSpan = document.createElement("span");
        etaSpan.className = "stand-eta";

        if (hasTimedEta) {
          if (etaEntry.arrived) {
            etaSpan.textContent = "已到達";
            ariaParts.push("已到達");
          } else if (etaEntry.etaMinutes < 60) {
            const minsText = etaEntry.etaMinutes === 0
              ? (Number.isFinite(etaEntry.distM) && etaEntry.distM < 300 ? "<1" : "1")
              : String(etaEntry.etaMinutes);
            const numSpan = document.createElement("span");
            numSpan.className = "stand-eta-num";
            numSpan.textContent = minsText;
            const unitSpan = document.createElement("span");
            unitSpan.className = "stand-eta-unit";
            unitSpan.textContent = "分鐘";
            etaSpan.append(numSpan, unitSpan);
            ariaParts.push(`${minsText} 分鐘`);
          } else {
            const hours = Math.floor(etaEntry.etaMinutes / 60);
            const mins = etaEntry.etaMinutes % 60;
            const hourText = mins === 0 ? `${hours}小時` : `${hours}時${mins}分`;
            etaSpan.textContent = hourText;
            ariaParts.push(hourText);
          }
        } else {
          etaSpan.classList.add("is-straight");
          const straightText = `直線 ${formatDistance(straightMeters)}`;
          etaSpan.textContent = straightText;
          ariaParts.push(straightText);
        }

        right.append(etaSpan);
        button.append(right);
      }

      button.setAttribute("aria-label", ariaParts.join("，"));
      fragment.append(button);
    }

    standsRows.append(fragment);
  }

  function updateMoreButton(totalCount) {
    if (!moreButton) {
      return;
    }

    const hasMoreRows = visibleLimit < totalCount;
    moreButton.hidden = !hasMoreRows;
    if (hasMoreRows) {
      const remaining = totalCount - visibleLimit;
      moreButton.textContent = `顯示更多（餘 ${remaining} 個）`;
    }
  }
})();
