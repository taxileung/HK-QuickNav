(() => {
  const colorButtons = [...document.querySelectorAll("[data-map-color]")];
  const crossBtn = document.querySelector("#map-cross-btn");
  const hideDeadBtn = document.querySelector("#map-hide-dead-btn");
  const searchInput = document.querySelector("#map-search-input");
  const searchResults = document.querySelector("#map-search-results");
  const locateBtn = document.querySelector("#map-locate-btn");
  const statusPill = document.querySelector("#map-status-pill");
  const legendToggleBtn = document.querySelector("#legend-toggle-btn");
  const legendPanel = document.querySelector("#legend-panel");
  const mapErrorBox = document.querySelector("#map-error");
  const navSheet = document.querySelector("#nav-sheet");
  const sheetTitle = document.querySelector("#sheet-title");
  const sheetBadges = document.querySelector("#sheet-badges");
  const sheetCloseBtn = document.querySelector("#sheet-close-btn");
  const sheetMeta = document.querySelector("#sheet-meta");
  const sheetNote = document.querySelector("#sheet-note");
  const sheetAliases = document.querySelector("#sheet-aliases");
  const wazeBtn = document.querySelector("#map-waze-btn");
  const googleBtn = document.querySelector("#map-google-btn");
  const streetviewBtn = document.querySelector("#map-streetview-btn");
  const amapBtn = document.querySelector("#map-amap-btn");
  const videoLink = document.querySelector("#map-video-link");

  if (!navSheet || !searchInput || !searchResults) {
    return;
  }

  const STORAGE_KEY_TAXI_COLOR = "hkqn.taxiColor";
  const HK_CENTER = [22.3193, 114.1694];
  const HK_MAX_RADIUS_METERS = 60000;
  const EARTH_RADIUS_METERS = 6371000;
  const DEG_TO_RAD = Math.PI / 180;

  const userAgent = navigator.userAgent;
  const isIPadOS = /Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1;
  const isIOS = /iP(hone|ad|od)/i.test(userAgent) || isIPadOS;
  const isAndroid = /Android/i.test(userAgent);
  const isDesktop = !isIOS && !isAndroid && !/Mobile/i.test(userAgent);

  const VERIFIED_STAND_CUSTOM_LINKS = {
    318: "坑口地鐵綠的站",
    424: "荃灣地鐵綠的站",
    118: "順利邨綠的站",
    304: "東壩的士站、涼亭、公廁",
  };

  const REGION_LABELS = {
    H: "港島",
    K: "九龍",
    N: "新界",
  };

  const STAND_TYPE_LABELS = {
    urban: "市區",
    nt: "新界",
    lantau: "大嶼山",
    both: "紅+綠",
    cross: "過海",
    urban_cross: "市區/過海",
  };

  const TYPE_PIN_COLORS = {
    urban: "#cc1b1b",
    nt: "#0a8739",
    lantau: "#0b58bd",
    cross: "#7c2ae8",
    urban_cross: "#7c2ae8",
  };

  const SPECIAL_MARK_BY_TYPE = {
    both: { text: "紅+綠", className: "is-both" },
    cross: { text: "過海", className: "is-cross" },
    urban_cross: { text: "市區/過海", className: "is-urban_cross" },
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

  const COLOR_ALLOWED_TYPES = {
    all: new Set(["urban", "nt", "lantau", "both", "cross", "urban_cross"]),
    red: new Set(["urban", "both", "cross", "urban_cross"]),
    green: new Set(["nt", "both"]),
    blue: new Set(["lantau"]),
  };

  const CROSS_HARBOUR_TYPES = new Set(["cross", "urban_cross"]);

  function cleanText(val) {
    return typeof val === "string" ? val.trim().replace(/\s+/g, " ") : "";
  }

  function normalizeSearchText(val) {
    return cleanText(val)
      .toLowerCase()
      .replace(/[\u3000\s]+/g, "")
      .replace(/村/g, "邨");
  }

  function isValidCoordinate(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }

  function isValidHkCoord(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 22.1 && lat <= 22.6 && lng >= 113.8 && lng <= 114.5;
  }

  function normalizeAliases(rawAliases) {
    const src = Array.isArray(rawAliases)
      ? rawAliases
      : typeof rawAliases === "string"
        ? rawAliases.split(/[,，、/]+/)
        : [];
    const seen = new Set();
    const out = [];
    for (const item of src) {
      const t = cleanText(item);
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out;
  }

  function normalizeVideoUrl(url) {
    const cleaned = cleanText(url);
    if (!cleaned) return "";
    try {
      const parsed = new URL(cleaned);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch (e) {
      return "";
    }
  }

  function normalizeStandMark(entry) {
    if (typeof entry === "string") {
      return { status: "dead", note: cleanText(entry), aliases: [], lat: null, lng: null };
    }
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const note = cleanText(entry.note);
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

  function buildCustomPlaceNameMap() {
    const map = new Map();
    const raw = typeof CUSTOM_PLACES !== "undefined" && Array.isArray(CUSTOM_PLACES) ? CUSTOM_PLACES : [];
    for (const item of raw) {
      const key = cleanText(item?.name);
      if (key) map.set(key, item);
    }
    return map;
  }

  function buildStands() {
    const rawStands = typeof TAXI_STANDS !== "undefined" && Array.isArray(TAXI_STANDS) ? TAXI_STANDS : [];
    const rawMarks = typeof STAND_MARKS !== "undefined" && STAND_MARKS && typeof STAND_MARKS === "object" ? STAND_MARKS : {};
    const rawCustom =
      typeof CUSTOM_TAXI_STANDS !== "undefined" && Array.isArray(CUSTOM_TAXI_STANDS) ? CUSTOM_TAXI_STANDS : [];
    const customMap = buildCustomPlaceNameMap();
    const seenIds = new Set();
    const list = [];

    function addRecord(item, mark) {
      const id = Number(item?.id);
      const name = cleanText(item?.n);
      const district = cleanText(item?.d);
      const type = cleanText(item?.t);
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
      let videoUrl = "";
      const linkedSearchTerms = [];

      const linkedName = VERIFIED_STAND_CUSTOM_LINKS[id];
      const linkedPlace = linkedName ? customMap.get(cleanText(linkedName)) : null;
      if (linkedPlace && isValidCoordinate(linkedPlace.latitude, linkedPlace.longitude)) {
        lat = linkedPlace.latitude;
        lng = linkedPlace.longitude;
        videoUrl = normalizeVideoUrl(linkedPlace.videoUrl);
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

      if (!isValidCoordinate(lat, lng)) {
        return;
      }

      seenIds.add(id);
      const region = cleanText(item?.r);
      const regionLabel = REGION_LABELS[region] || "";
      const crossRegionLabel = CROSS_HARBOUR_TYPES.has(type) && (region === "H" || region === "K") ? regionLabel : "";
      const nameEn = cleanText(item?.e);
      const hours = cleanText(item?.h);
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
        videoUrl,
        deadStatus,
        standNote,
        aliases,
        searchNorm: normalizeSearchText(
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
            .map(cleanText)
            .filter(Boolean)
            .join(" "),
        ),
      });
    }

    for (const item of rawStands) {
      const id = Number(item?.id);
      const mark = Number.isInteger(id) && Object.prototype.hasOwnProperty.call(rawMarks, id)
        ? normalizeStandMark(rawMarks[id])
        : null;
      addRecord(item, mark);
    }

    for (const item of rawCustom) {
      const id = Number(item?.id);
      const inlineMark = normalizeStandMark(item);
      const overrideMark = Number.isInteger(id) && Object.prototype.hasOwnProperty.call(rawMarks, id)
        ? normalizeStandMark(rawMarks[id])
        : null;
      addRecord(item, overrideMark || inlineMark);
    }

    return list;
  }

  function loadInitialColor() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_TAXI_COLOR);
      if (saved && Object.prototype.hasOwnProperty.call(COLOR_ALLOWED_TYPES, saved)) {
        return saved;
      }
    } catch (e) {
      // Ignore storage error
    }
    return "all";
  }

  const stands = buildStands();
  const standById = new Map(stands.map((s) => [s.id, s]));

  let activeColor = loadInitialColor();
  let crossOnly = false;
  let hideDead = false;
  let selectedStandId = null;
  let userLocation = null;
  let isComposing = false;
  let toastTimer = null;

  let map = null;
  const markersById = new Map();
  let userMarker = null;

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const dLat = (lat2 - lat1) * DEG_TO_RAD;
    const dLng = (lng2 - lng1) * DEG_TO_RAD;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
  }

  function formatDistance(meters) {
    if (!Number.isFinite(meters)) return "";
    if (meters < 1000) return `${Math.round(meters)}m`;
    return `${(meters / 1000).toFixed(1)}km`;
  }

  function showStatusToast(msg) {
    if (!statusPill) return;
    statusPill.textContent = msg;
    statusPill.hidden = !msg;
    if (toastTimer) window.clearTimeout(toastTimer);
    if (msg) {
      toastTimer = window.setTimeout(() => {
        statusPill.hidden = true;
      }, 3000);
    }
  }

  function isDeadHiddenForFilter(stand) {
    if (!hideDead || !stand.deadStatus) {
      return false;
    }
    if (stand.deadStatus === "dead") return true;
    if (stand.deadStatus === "dead_red" && activeColor === "red") return true;
    if (stand.deadStatus === "dead_green" && activeColor === "green") return true;
    return false;
  }

  function getFilteredStands() {
    const allowed = COLOR_ALLOWED_TYPES[activeColor] || COLOR_ALLOWED_TYPES.all;
    const onlyCross = (activeColor === "all" || activeColor === "red") && crossOnly;

    return stands.filter((stand) => {
      if (!allowed.has(stand.type)) return false;
      if (onlyCross && !CROSS_HARBOUR_TYPES.has(stand.type)) return false;
      if (isDeadHiddenForFilter(stand)) return false;
      return true;
    });
  }

  function syncToolbarUi() {
    colorButtons.forEach((btn) => {
      const isAct = btn.dataset.mapColor === activeColor;
      btn.classList.toggle("is-active", isAct);
      btn.setAttribute("aria-pressed", isAct ? "true" : "false");
    });

    if (crossBtn) {
      const canCross = activeColor === "all" || activeColor === "red";
      crossBtn.hidden = !canCross;
      const isAct = canCross && crossOnly;
      crossBtn.classList.toggle("is-active", isAct);
      crossBtn.setAttribute("aria-pressed", isAct ? "true" : "false");
    }

    if (hideDeadBtn) {
      hideDeadBtn.classList.toggle("is-active", hideDead);
      hideDeadBtn.setAttribute("aria-pressed", hideDead ? "true" : "false");
    }
  }

  function buildPinIcon(stand) {
    const isSel = selectedStandId === stand.id;
    const selCls = isSel ? " is-selected" : "";

    if (stand.deadStatus === "dead") {
      return L.divIcon({
        className: "",
        html: `<div class="pub-pin is-dead${selCls}">死</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
    }
    if (stand.deadStatus === "dead_red") {
      return L.divIcon({
        className: "",
        html: `<div class="pub-pin is-dead-red${selCls}">紅死</div>`,
        iconSize: [28, 20],
        iconAnchor: [14, 10],
      });
    }
    if (stand.deadStatus === "dead_green") {
      return L.divIcon({
        className: "",
        html: `<div class="pub-pin is-dead-green${selCls}">綠死</div>`,
        iconSize: [28, 20],
        iconAnchor: [14, 10],
      });
    }
    if (stand.type === "both") {
      return L.divIcon({
        className: "",
        html: `<div class="pub-pin is-both${selCls}"></div>`,
        iconSize: [17, 17],
        iconAnchor: [8.5, 8.5],
      });
    }
    const color = TYPE_PIN_COLORS[stand.type] || "#cc1b1b";
    return L.divIcon({
      className: "",
      html: `<div class="pub-pin is-simple${selCls}" style="background:${color};"></div>`,
      iconSize: [15, 15],
      iconAnchor: [7.5, 7.5],
    });
  }

  function getPinZIndex(stand) {
    if (selectedStandId === stand.id) return 900;
    if (stand.deadStatus) return 400;
    return 100;
  }

  function renderMarkers() {
    if (!map) return;
    const visible = new Set(getFilteredStands().map((s) => s.id));
    for (const [id, marker] of markersById.entries()) {
      const show = visible.has(id);
      if (show && !map.hasLayer(marker)) {
        marker.addTo(map);
      } else if (!show && map.hasLayer(marker)) {
        marker.remove();
      }
    }
  }

  function renderNavSheet() {
    const stand = selectedStandId ? standById.get(selectedStandId) : null;
    if (!stand) {
      navSheet.hidden = true;
      wazeBtn.disabled = true;
      googleBtn.disabled = true;
      if (streetviewBtn) streetviewBtn.disabled = true;
      amapBtn.disabled = true;
      videoLink.hidden = true;
      return;
    }

    navSheet.hidden = false;
    sheetTitle.textContent = stand.name;
    sheetBadges.textContent = "";

    const special = SPECIAL_MARK_BY_TYPE[stand.type];
    if (special) {
      const badge = document.createElement("span");
      badge.className = `stand-mark ${special.className}`;
      badge.textContent = special.text;
      sheetBadges.append(badge);
    }

    if (stand.deadStatus) {
      const deadBadge = document.createElement("span");
      deadBadge.className =
        stand.deadStatus === "dead_red"
          ? "stand-mark is-dead is-dead-red"
          : stand.deadStatus === "dead_green"
            ? "stand-mark is-dead is-dead-green"
            : "stand-mark is-dead";
      deadBadge.textContent =
        stand.deadStatus === "dead_red"
          ? "紅的死站"
          : stand.deadStatus === "dead_green"
            ? "綠的死站"
            : "死站";
      sheetBadges.append(deadBadge);
    }

    const metaParts = [];
    if (stand.crossRegionLabel) metaParts.push(stand.crossRegionLabel);
    metaParts.push(stand.district);
    if (userLocation) {
      metaParts.push(`直線 ${formatDistance(haversineMeters(userLocation.lat, userLocation.lng, stand.lat, stand.lng))}`);
    }
    if (stand.shortHours) metaParts.push(stand.shortHours);
    sheetMeta.textContent = metaParts.join(" · ");

    if (stand.standNote) {
      sheetNote.hidden = false;
      sheetNote.textContent = `備註：${stand.standNote}`;
    } else {
      sheetNote.hidden = true;
    }

    if (stand.aliases.length) {
      sheetAliases.hidden = false;
      sheetAliases.textContent = `別名：${stand.aliases.join("、")}`;
    } else {
      sheetAliases.hidden = true;
    }

    wazeBtn.disabled = false;
    googleBtn.disabled = false;
    if (streetviewBtn) streetviewBtn.disabled = false;
    amapBtn.disabled = false;

    if (stand.videoUrl) {
      videoLink.hidden = false;
      videoLink.href = stand.videoUrl;
    } else {
      videoLink.hidden = true;
      videoLink.removeAttribute("href");
    }
  }

  function selectStandById(id, panToStand = false) {
    const prevId = selectedStandId;
    selectedStandId = standById.has(id) ? id : null;
    if (map) {
      if (prevId && markersById.has(prevId)) {
        const prevStand = standById.get(prevId);
        markersById.get(prevId).setIcon(buildPinIcon(prevStand));
        markersById.get(prevId).setZIndexOffset(getPinZIndex(prevStand));
      }
      if (selectedStandId && markersById.has(selectedStandId)) {
        const curStand = standById.get(selectedStandId);
        markersById.get(selectedStandId).setIcon(buildPinIcon(curStand));
        markersById.get(selectedStandId).setZIndexOffset(getPinZIndex(curStand));
        if (panToStand) {
          map.flyTo([curStand.lat, curStand.lng], Math.max(map.getZoom(), 17), { duration: 0.4 });
        }
      }
    }
    renderNavSheet();
  }

  function updateSearchDropdown() {
    const rawQuery = searchInput.value.trim();
    if (!rawQuery) {
      searchResults.textContent = "";
      searchResults.hidden = true;
      return;
    }

    const tokens = rawQuery.split(/\s+/).map(normalizeSearchText).filter(Boolean);
    const pool = getFilteredStands().filter((s) => tokens.every((t) => s.searchNorm.includes(t)));
    if (userLocation) {
      pool.sort(
        (a, b) =>
          haversineMeters(userLocation.lat, userLocation.lng, a.lat, a.lng) -
          haversineMeters(userLocation.lat, userLocation.lng, b.lat, b.lng),
      );
    }

    searchResults.textContent = "";
    const slice = pool.slice(0, 8);
    if (!slice.length) {
      const empty = document.createElement("div");
      empty.style.padding = "9px 10px";
      empty.style.fontSize = "0.82rem";
      empty.style.color = "var(--muted)";
      empty.textContent = "找不到符合的的士站。";
      searchResults.append(empty);
      searchResults.hidden = false;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const stand of slice) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "map-search-item";

      const title = document.createElement("div");
      title.style.fontWeight = "700";
      title.style.fontSize = "0.96rem";
      title.style.lineHeight = "1.35";
      title.textContent = stand.name;

      let aliasEl = null;
      if (Array.isArray(stand.aliases) && stand.aliases.length) {
        aliasEl = document.createElement("div");
        aliasEl.className = "map-search-aliases";
        aliasEl.textContent = `別名：${stand.aliases.join("、")}`;
      }

      const subParts = [];
      if (stand.crossRegionLabel) subParts.push(stand.crossRegionLabel);
      subParts.push(stand.district, stand.typeLabel);
      if (stand.deadStatus === "dead") subParts.push("死站");
      else if (stand.deadStatus === "dead_red") subParts.push("紅的死站");
      else if (stand.deadStatus === "dead_green") subParts.push("綠的死站");
      if (userLocation) {
        subParts.push(formatDistance(haversineMeters(userLocation.lat, userLocation.lng, stand.lat, stand.lng)));
      }
      const sub = document.createElement("div");
      sub.style.fontSize = "0.82rem";
      sub.style.color = "var(--muted)";
      sub.textContent = subParts.join(" · ");

      if (aliasEl) {
        btn.append(title, aliasEl, sub);
      } else {
        btn.append(title, sub);
      }
      btn.addEventListener("click", () => {
        searchResults.hidden = true;
        selectStandById(stand.id, true);
      });
      frag.append(btn);
    }
    searchResults.append(frag);
    searchResults.hidden = false;
  }

  function formatCoord(val) {
    return val.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  }

  function openInNewTab(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function openWithFallback(appUrl, fallbackUrl) {
    if (appUrl === fallbackUrl) {
      if (isDesktop) {
        openInNewTab(fallbackUrl);
        return;
      }
      window.location.href = fallbackUrl;
      return;
    }

    const cleanup = () => {
      window.clearTimeout(fallbackTimer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", cleanup);
      window.removeEventListener("pagehide", cleanup);
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") cleanup();
    };
    const fallbackTimer = window.setTimeout(() => {
      cleanup();
      window.location.href = fallbackUrl;
    }, 700);

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", cleanup, { once: true });
    window.addEventListener("pagehide", cleanup, { once: true });

    try {
      window.location.href = appUrl;
    } catch (e) {
      cleanup();
      window.location.href = fallbackUrl;
    }
  }

  function launchNavigation(provider) {
    const stand = selectedStandId ? standById.get(selectedStandId) : null;
    if (!stand) return;
    const latText = formatCoord(stand.lat);
    const lngText = formatCoord(stand.lng);

    if (provider === "waze") {
      const url = `https://waze.com/ul?ll=${encodeURIComponent(`${latText},${lngText}`)}&navigate=yes&utm_source=HKQuickNav`;
      if (isDesktop) {
        openInNewTab(url);
      } else {
        window.location.href = url;
      }
      return;
    }

    if (provider === "google") {
      const destText = `${latText},${lngText}`;
      const fallbackUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destText)}&travelmode=driving`;
      const appUrl = isIOS
        ? `comgooglemaps://?daddr=${encodeURIComponent(destText)}&directionsmode=driving`
        : isAndroid
          ? `intent://maps.google.com/maps?daddr=${encodeURIComponent(destText)}&directionsmode=driving#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`
          : fallbackUrl;
      openWithFallback(appUrl, fallbackUrl);
      return;
    }

    if (provider === "streetview") {
      const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(latText)},${encodeURIComponent(lngText)}`;
      if (isDesktop) {
        openInNewTab(url);
      } else {
        window.location.href = url;
      }
      return;
    }

    if (provider === "amap") {
      const dest = `${lngText},${latText},${stand.name || "目的地"}`;
      const fallbackUrl = `https://uri.amap.com/navigation?to=${encodeURIComponent(dest)}&mode=car&policy=0&coordinate=wgs84&src=HKQuickNav`;
      const placeName = encodeURIComponent(stand.name || "目的地");
      const appUrl = isIOS
        ? `iosamap://navi?sourceApplication=HKQuickNav&poiname=${placeName}&lat=${encodeURIComponent(latText)}&lon=${encodeURIComponent(lngText)}&dev=1&style=0`
        : isAndroid
          ? `androidamap://navi?sourceApplication=HKQuickNav&poiname=${placeName}&lat=${encodeURIComponent(latText)}&lon=${encodeURIComponent(lngText)}&dev=1&style=0`
          : fallbackUrl;
      openWithFallback(appUrl, fallbackUrl);
    }
  }

  function requestUserLocate(silent = false) {
    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      if (!silent) showStatusToast("瀏覽器不支援定位。");
      return;
    }
    if (!silent && locateBtn) {
      locateBtn.disabled = true;
      locateBtn.textContent = "定位中...";
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (locateBtn) {
          locateBtn.disabled = false;
          locateBtn.textContent = "定位";
        }
        const lat = Number(pos?.coords?.latitude);
        const lng = Number(pos?.coords?.longitude);
        if (!isValidCoordinate(lat, lng)) return;
        userLocation = { lat, lng };
        const inHK = haversineMeters(lat, lng, HK_CENTER[0], HK_CENTER[1]) <= HK_MAX_RADIUS_METERS;
        if (map && inHK) {
          if (!userMarker) {
            userMarker = L.marker([lat, lng], {
              icon: L.divIcon({
                className: "",
                html: '<div class="pub-user-pin"></div>',
                iconSize: [16, 16],
                iconAnchor: [8, 8],
              }),
              zIndexOffset: 1000,
            }).addTo(map);
          } else {
            userMarker.setLatLng([lat, lng]);
          }
          map.flyTo([lat, lng], Math.max(map.getZoom(), 15), { duration: 0.45 });
        } else if (!silent && !inHK) {
          showStatusToast("目前位置不在香港範圍內。");
        }
        renderNavSheet();
      },
      () => {
        if (locateBtn) {
          locateBtn.disabled = false;
          locateBtn.textContent = "定位";
        }
        if (!silent) {
          showStatusToast("未能取得位置，請檢查瀏覽器定位權限。");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  colorButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextColor = btn.dataset.mapColor || "all";
      if (!Object.prototype.hasOwnProperty.call(COLOR_ALLOWED_TYPES, nextColor)) return;
      activeColor = nextColor;
      crossOnly = false;
      syncToolbarUi();
      renderMarkers();
      updateSearchDropdown();
    });
  });

  crossBtn?.addEventListener("click", () => {
    if (activeColor !== "all" && activeColor !== "red") return;
    crossOnly = !crossOnly;
    syncToolbarUi();
    renderMarkers();
    updateSearchDropdown();
  });

  hideDeadBtn?.addEventListener("click", () => {
    hideDead = !hideDead;
    syncToolbarUi();
    renderMarkers();
    updateSearchDropdown();
  });

  searchInput.addEventListener("compositionstart", () => {
    isComposing = true;
  });
  searchInput.addEventListener("compositionend", () => {
    isComposing = false;
    updateSearchDropdown();
  });
  searchInput.addEventListener("input", (e) => {
    if (isComposing || e.isComposing) return;
    updateSearchDropdown();
  });
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) {
      updateSearchDropdown();
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target !== searchInput && !searchResults.contains?.(e.target)) {
      searchResults.hidden = true;
    }
  });

  sheetCloseBtn?.addEventListener("click", () => {
    selectStandById(null, false);
  });

  locateBtn?.addEventListener("click", () => {
    requestUserLocate(false);
  });

  wazeBtn?.addEventListener("click", () => launchNavigation("waze"));
  googleBtn?.addEventListener("click", () => launchNavigation("google"));
  streetviewBtn?.addEventListener("click", () => launchNavigation("streetview"));
  amapBtn?.addEventListener("click", () => launchNavigation("amap"));

  if (legendToggleBtn && legendPanel) {
    const startExpanded = (window.innerWidth || 800) >= 720;
    legendPanel.hidden = !startExpanded;
    legendToggleBtn.setAttribute("aria-expanded", startExpanded ? "true" : "false");
    legendToggleBtn.addEventListener("click", () => {
      const nextHidden = !legendPanel.hidden;
      legendPanel.hidden = nextHidden;
      legendToggleBtn.setAttribute("aria-expanded", !nextHidden ? "true" : "false");
    });
  }

  function initMap() {
    if (typeof window.L === "undefined") {
      if (mapErrorBox) {
        mapErrorBox.hidden = false;
        mapErrorBox.textContent = "未能載入地圖元件，請檢查網絡連線後再試。";
      }
      return;
    }

    map = L.map("map", {
      center: HK_CENTER,
      zoom: 12,
      preferCanvas: false,
    });

    const labelPane = map.createPane("hkLabelsPane");
    labelPane.style.zIndex = "350";
    labelPane.style.pointerEvents = "none";

    const hkBase = L.tileLayer(
      "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/basemap/wgs84/{z}/{x}/{y}.png",
      { maxZoom: 20, attribution: "© LandsD" },
    ).addTo(map);
    const hkLabels = L.tileLayer(
      "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/label/hk/tc/wgs84/{z}/{x}/{y}.png",
      { maxZoom: 20, pane: "hkLabelsPane" },
    ).addTo(map);

    const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20,
      maxNativeZoom: 19,
      attribution: "© OSM",
    });

    const satLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 20, maxNativeZoom: 19, attribution: "© Esri" },
    );

    map.on("baselayerchange", (e) => {
      if (e.layer === hkBase) {
        if (!map.hasLayer(hkLabels)) hkLabels.addTo(map);
      } else if (map.hasLayer(hkLabels)) {
        map.removeLayer(hkLabels);
      }
    });

    L.control
      .layers(
        {
          "香港地圖（繁中）": hkBase,
          OpenStreetMap: osmLayer,
          衛星影像: satLayer,
        },
        null,
        { position: "topleft" },
      )
      .addTo(map);

    for (const stand of stands) {
      const marker = L.marker([stand.lat, stand.lng], {
        icon: buildPinIcon(stand),
        zIndexOffset: getPinZIndex(stand),
      });
      marker.on("click", () => {
        selectStandById(stand.id, false);
      });
      markersById.set(stand.id, marker);
    }

    renderMarkers();
    requestUserLocate(true);
  }

  function loadLeafletAndStart() {
    const cdns = [
      {
        css: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
        js: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
      },
      {
        css: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css",
        js: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js",
      },
    ];

    function tryIndex(idx) {
      if (typeof window.L !== "undefined") {
        initMap();
        return;
      }
      if (idx >= cdns.length) {
        initMap();
        return;
      }
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = cdns[idx].css;
      document.head.append(link);

      const script = document.createElement("script");
      script.src = cdns[idx].js;
      script.onload = () => {
        if (typeof window.L !== "undefined") initMap();
        else tryIndex(idx + 1);
      };
      script.onerror = () => {
        link.remove();
        tryIndex(idx + 1);
      };
      document.head.append(script);
    }

    tryIndex(0);
  }

  window.__HKQN_PUBLIC_MAP__ = {
    getAllStands: () => stands,
    getFilteredStands,
    selectStandById,
    setFilters: ({ color, cross, hideDeadFlag } = {}) => {
      if (color && Object.prototype.hasOwnProperty.call(COLOR_ALLOWED_TYPES, color)) activeColor = color;
      if (cross !== undefined) crossOnly = Boolean(cross);
      if (hideDeadFlag !== undefined) hideDead = Boolean(hideDeadFlag);
      syncToolbarUi();
      renderMarkers();
    },
  };

  syncToolbarUi();
  loadLeafletAndStart();
})();
