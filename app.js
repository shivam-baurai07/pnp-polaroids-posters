// ============================================================
// pnp — Posters N Polaroids | Main Storefront Engine (app.js)
// ============================================================

const CONFIG = {
  BRAND_NAME: "pnp (Posters N Polaroids)",
  WHATSAPP_NUMBER: "918384835221", // Replace with your 10-digit WhatsApp number prefixed by 91

  // Published CSV URL of InkGrid_Poster_Database -> Catalog tab
  // (File -> Share -> Publish to web -> Catalog -> CSV)
  CATALOG_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQre8-_qY5rw0S5nymushfkM2S2ZjQa_Fhdm_OR7tHnP0xw4xCvNftAtVEp6ynzdIkePK-OR-RFlyrY/pub?gid=0&single=true&output=csv",

  // Deployed Google Apps Script Web App URL from PnP_Polaroids_Photostrips_Database
  // Used here to load live Wall_Packs_Pricing & discounts
  CUSTOM_API_URL: "https://script.google.com/macros/s/AKfycbxh59TnS69lZU-ywAUHdT_qOpF99TVwxFMkimwcWuoQy4R1nMIOZfRzROQutnjbJEImFw/exec",
};

// ============================================================
// FALLBACK SAMPLE CATALOG (Shown only if CSV URL isn't set yet)
// ============================================================
const DEMO_CATALOG = [
  { Code: "MM-001", Title: "Arctic Monkeys", Category: "Music & Minimalist", Tags: "arctic monkeys am band", Image_URL: "../02_Web_Thumbnails/MM-001_Arctic_Monkeys.jpg", A6_Stock: 5, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
  { Code: "AN-001", Title: "Berserk 1", Category: "Anime And Manga", Tags: "anime manga berserk guts", Image_URL: "../02_Web_Thumbnails/AN-001_Berserk_1.jpg", A6_Stock: 3, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
  { Code: "SF-001", Title: "Spider Man 1", Category: "Sci-Fi & Fantasy", Tags: "spider man marvel comic", Image_URL: "../02_Web_Thumbnails/SF-001_Spider_Man.jpg", A6_Stock: 4, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
  { Code: "BW-001", Title: "Jab We Met", Category: "Bollywood & Movies", Tags: "bollywood movie retro", Image_URL: "../02_Web_Thumbnails/BW-001_Jab_We_Met.jpg", A6_Stock: 0, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
  { Code: "MH-001", Title: "Mr Madafaka", Category: "Memes & Hostel", Tags: "memes hostel funny", Image_URL: "../02_Web_Thumbnails/MH-001_Mr_Madafaka.jpg", A6_Stock: 0, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
  { Code: "SS-001", Title: "Friends 1", Category: "Series & Sitcoms", Tags: "friends sitcom tv show", Image_URL: "../02_Web_Thumbnails/SS-001_Friends_1.jpg", A6_Stock: 0, A4_Stock: 0, A3_Stock: 0, A6_Price: 15, A4_Price: 39, A3_Price: 69, Discount: 0, Active: true },
];

// ============================================================
// 7 WALL PACK LAYOUT DEFINITIONS (Synced live with Wall_Packs_Pricing)
// ============================================================
function makeGridSlots(cols, rows, size, padX = 4, padY = 4, gap = 2.5) {
  const slots = [];
  const w = (100 - padX * 2 - gap * (cols - 1)) / cols;
  const h = (100 - padY * 2 - gap * (rows - 1)) / rows;
  let n = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        id: n++,
        size,
        x: +(padX + c * (w + gap)).toFixed(2),
        y: +(padY + r * (h + gap)).toFixed(2),
        w: +w.toFixed(2),
        h: +h.toFixed(2),
      });
    }
  }
  return slots;
}

const WALL_DESIGNS = [
  {
    id: 1,
    packId: "WP-01",
    tag: "DUAL HERO",
    name: "#1 Dual Hero Collage",
    spec: "2×A3 + 8×A4 + 8×A6 (18 posters)",
    basePrice: 499,
    discountPct: 0,
    price: 499,
    mrp: 798,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#FFF0F6]",
    badgeBg: "bg-[#FF4DA6]",
    slots: [
      { id: 1, size: "A3", x: 26, y: 24, w: 23, h: 52 },
      { id: 2, size: "A3", x: 51, y: 24, w: 23, h: 52 },
      // Top row
      { id: 3, size: "A6", x: 18, y: 4, w: 10, h: 17 },
      { id: 4, size: "A4", x: 30, y: 2, w: 13, h: 19 },
      { id: 5, size: "A6", x: 45, y: 4, w: 10, h: 17 },
      { id: 6, size: "A4", x: 57, y: 2, w: 13, h: 19 },
      { id: 7, size: "A6", x: 72, y: 4, w: 10, h: 17 },
      // Left side
      { id: 8, size: "A4", x: 11, y: 24, w: 13, h: 24 },
      { id: 9, size: "A4", x: 11, y: 52, w: 13, h: 24 },
      // Right side
      { id: 10, size: "A4", x: 76, y: 24, w: 13, h: 24 },
      { id: 11, size: "A4", x: 76, y: 52, w: 13, h: 24 },
      // Bottom row
      { id: 12, size: "A6", x: 18, y: 79, w: 10, h: 17 },
      { id: 13, size: "A4", x: 30, y: 79, w: 13, h: 19 },
      { id: 14, size: "A6", x: 45, y: 79, w: 10, h: 17 },
      { id: 15, size: "A4", x: 57, y: 79, w: 13, h: 19 },
      { id: 16, size: "A6", x: 72, y: 79, w: 10, h: 17 },
      // Outer mini accents
      { id: 17, size: "A6", x: 2, y: 41, w: 7.5, h: 18 },
      { id: 18, size: "A6", x: 90.5, y: 41, w: 7.5, h: 18 },
    ],
  },
  {
    id: 2,
    packId: "WP-02",
    tag: "5-PIECE",
    name: "#2 5-Piece Starter Pack",
    spec: "1×A3 + 2×A4 + 2×A6 (5 posters)",
    basePrice: 189,
    discountPct: 0,
    price: 189,
    mrp: 249,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#FEFCE8]",
    badgeBg: "bg-[#FACC15]",
    slots: [
      { id: 1, size: "A3", x: 36, y: 12, w: 28, h: 76 },
      { id: 2, size: "A4", x: 14, y: 14, w: 19, h: 40 },
      { id: 3, size: "A6", x: 18, y: 58, w: 15, h: 28 },
      { id: 4, size: "A6", x: 67, y: 14, w: 15, h: 28 },
      { id: 5, size: "A4", x: 67, y: 46, w: 19, h: 40 },
    ],
  },
  {
    id: 3,
    packId: "WP-03",
    tag: "10-PIECE",
    name: "#3 10-Piece Balanced",
    spec: "2×A3 + 4×A4 + 4×A6 (10 posters)",
    basePrice: 319,
    discountPct: 0,
    price: 319,
    mrp: 418,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#ECFEFF]",
    badgeBg: "bg-[#38BDF8]",
    slots: [
      { id: 1, size: "A3", x: 26, y: 16, w: 22, h: 66 },
      { id: 2, size: "A3", x: 52, y: 16, w: 22, h: 66 },
      { id: 3, size: "A4", x: 7, y: 12, w: 16, h: 36 },
      { id: 4, size: "A4", x: 7, y: 52, w: 16, h: 36 },
      { id: 5, size: "A4", x: 77, y: 12, w: 16, h: 36 },
      { id: 6, size: "A4", x: 77, y: 52, w: 16, h: 36 },
      { id: 7, size: "A6", x: 28, y: 2, w: 10, h: 12 },
      { id: 8, size: "A6", x: 62, y: 2, w: 10, h: 12 },
      { id: 9, size: "A6", x: 28, y: 85, w: 10, h: 12 },
      { id: 10, size: "A6", x: 62, y: 85, w: 10, h: 12 },
    ],
  },
  {
    id: 4,
    packId: "WP-04",
    tag: "WIDE",
    name: "#4 Wide Desk Collage",
    spec: "1×A3 + 4×A4 + 4×A6 (9 posters)",
    basePrice: 339,
    discountPct: 0,
    price: 339,
    mrp: 449,
    active: true,
    aspect: "18 / 9",
    cardBg: "bg-[#F4FCE3]",
    badgeBg: "bg-[#A3E635]",
    slots: [
      { id: 1, size: "A3", x: 40, y: 10, w: 20, h: 80 },
      { id: 2, size: "A4", x: 22, y: 10, w: 15, h: 48 },
      { id: 3, size: "A6", x: 24, y: 62, w: 13, h: 28 },
      { id: 4, size: "A4", x: 63, y: 10, w: 15, h: 48 },
      { id: 5, size: "A6", x: 63, y: 62, w: 13, h: 28 },
      { id: 6, size: "A4", x: 4, y: 16, w: 15, h: 44 },
      { id: 7, size: "A6", x: 6, y: 64, w: 12, h: 24 },
      { id: 8, size: "A4", x: 81, y: 16, w: 15, h: 44 },
      { id: 9, size: "A6", x: 82, y: 64, w: 12, h: 24 },
    ],
  },
  {
    id: 5,
    packId: "WP-05",
    tag: "ASYMMETRIC",
    name: "#5 Asymmetric Studio",
    spec: "3×A3 + 6×A4 + 6×A6 (15 posters)",
    basePrice: 640,
    discountPct: 0,
    price: 640,
    mrp: 849,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#FAF5FF]",
    badgeBg: "bg-[#C084FC]",
    slots: [
      { id: 1, size: "A3", x: 6, y: 12, w: 22, h: 52 },
      { id: 2, size: "A3", x: 38, y: 24, w: 22, h: 52 },
      { id: 3, size: "A3", x: 70, y: 10, w: 22, h: 52 },
      { id: 4, size: "A4", x: 6, y: 68, w: 14, h: 26 },
      { id: 5, size: "A6", x: 22, y: 68, w: 10, h: 22 },
      { id: 6, size: "A4", x: 30, y: 4, w: 14, h: 18 },
      { id: 7, size: "A4", x: 47, y: 4, w: 14, h: 18 },
      { id: 8, size: "A6", x: 38, y: 79, w: 10, h: 17 },
      { id: 9, size: "A6", x: 50, y: 79, w: 10, h: 17 },
      { id: 10, size: "A4", x: 63, y: 65, w: 14, h: 28 },
      { id: 11, size: "A4", x: 79, y: 65, w: 14, h: 28 },
      { id: 12, size: "A6", x: 30, y: 26, w: 6, h: 16 },
      { id: 13, size: "A6", x: 30, y: 46, w: 6, h: 16 },
      { id: 14, size: "A6", x: 62, y: 26, w: 6, h: 16 },
      { id: 15, size: "A6", x: 62, y: 46, w: 6, h: 16 },
    ],
  },
  {
    id: 6,
    packId: "WP-06",
    tag: "MEGA",
    name: "#6 Mega Grid Pack",
    spec: "16-Poster Gallery Grid (A4/A6 Mix)",
    basePrice: 499,
    discountPct: 0,
    price: 499,
    mrp: 699,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#FFF7ED]",
    badgeBg: "bg-[#FB923C]",
    slots: makeGridSlots(4, 4, "A4", 8, 6, 3),
  },
  {
    id: 7,
    packId: "WP-07",
    tag: "ULTRA",
    name: "#7 Ultra Full Wall",
    spec: "24-Poster Full Hostel Wall Takeover",
    basePrice: 1199,
    discountPct: 0,
    price: 1199,
    mrp: 1599,
    active: true,
    aspect: "16 / 10",
    cardBg: "bg-[#F0FDFA]",
    badgeBg: "bg-[#2DD4BF]",
    slots: makeGridSlots(6, 4, "A4", 4, 6, 2),
  },
];

// ============================================================
// GLOBAL APP STATE
// ============================================================
let allPosters = [];
let activeCategory = "All";
let searchQuery = "";
let cart = []; // Individual posters: { code, title, size, unitPrice, qty, image }
let wallPackCart = []; // Custom wall packs: { uid, packId, name, price, placements: [{slotId, size, code, title}] }

// Wall Studio Modal State
let activeWallDesignId = 1;
let studioPlacements = {}; // { slotId: posterObj }
let studioSelectedSlot = 1;
let studioShowLabels = true;
let studioPickerExpanded = false;
let studioSearchQuery = "";
let studioCategory = "All";

// ============================================================
// INITIALIZATION
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  wireStaticEvents();
  loadCatalog();
  loadLiveWallPackPrices();
});

function wireStaticEvents() {
  const searchEl = document.getElementById("searchInput");
  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderPosterGrid();
    });
  }

  document.getElementById("openCartBtn")?.addEventListener("click", () => {
    document.getElementById("cartDrawerBackdrop").classList.remove("hidden");
  });
  document.getElementById("closeCartBtn")?.addEventListener("click", () => {
    document.getElementById("cartDrawerBackdrop").classList.add("hidden");
  });
  document.getElementById("cartDrawerBackdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "cartDrawerBackdrop") e.target.classList.add("hidden");
  });

  // Wall Studio Picker Controls
  document.getElementById("studioSearchInput")?.addEventListener("input", (e) => {
    studioSearchQuery = e.target.value.trim().toLowerCase();
    renderStudioPosterGrid();
  });

  document.getElementById("studioCategoryFilter")?.addEventListener("change", (e) => {
    studioCategory = e.target.value;
    renderStudioPosterGrid();
  });

  document.getElementById("toggleStudioPickerWidth")?.addEventListener("click", () => {
    studioPickerExpanded = !studioPickerExpanded;
    applyStudioPickerWidth();
  });
}

// ============================================================
// CSV PARSER & LIVE CATALOG LOADING
// ============================================================
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(field);
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((v) => v.trim() !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => (obj[h] = (r[idx] || "").trim()));
    return {
      Code: obj.Code || "",
      Title: obj.Title || "Untitled Poster",
      Category: (obj.Category || "General").trim(),
      Tags: obj.Tags || "",
      Image_URL: obj.Image_URL || "",
      A6_Stock: Number(obj.A6_Stock || 0),
      A4_Stock: Number(obj.A4_Stock || 0),
      A3_Stock: Number(obj.A3_Stock || 0),
      A6_Price: Number(obj.A6_Price || 15),
      A4_Price: Number(obj.A4_Price || 39),
      A3_Price: Number(obj.A3_Price || 69),
      Discount: Number(obj.Discount || 0),
      Active: String(obj.Active || "TRUE").toUpperCase() === "TRUE",
    };
  });
}

async function loadCatalog() {
  const modeBadge = document.getElementById("dataModeBadge");
  const isConfigured =
    CONFIG.CATALOG_CSV_URL &&
    CONFIG.CATALOG_CSV_URL.startsWith("http") &&
    !CONFIG.CATALOG_CSV_URL.includes("PASTE_YOUR");

  if (!isConfigured) {
    allPosters = DEMO_CATALOG;
    modeBadge.textContent = "DEMO MODE";
    modeBadge.className = "px-2 py-0.5 rounded-md bg-[#FACC15] border-2 border-black text-[10px]";
    finishCatalogInit();
    return;
  }

  try {
    const res = await fetch(CONFIG.CATALOG_CSV_URL);
    if (!res.ok) throw new Error("Failed to fetch catalog CSV");
    const csvText = await res.text();
    const parsed = parseCSV(csvText).filter((p) => p.Code && p.Active);
    allPosters = parsed.length ? parsed : DEMO_CATALOG;
    modeBadge.textContent = "🟢 LIVE";
    modeBadge.className = "px-2 py-0.5 rounded-md bg-[#A3E635] border-2 border-black text-[10px]";
  } catch (err) {
    console.warn("Catalog fetch failed, falling back to DEMO:", err);
    allPosters = DEMO_CATALOG;
    modeBadge.textContent = "OFFLINE DEMO";
    modeBadge.className = "px-2 py-0.5 rounded-md bg-[#FB923C] border-2 border-black text-[10px]";
  }
  finishCatalogInit();
}

function finishCatalogInit() {
  renderCategoryPills();
  renderWallPackCards();
  renderPosterGrid();
  syncCartUI();
}

// ============================================================
// LIVE WALL PACK PRICING FROM PnP_Polaroids_Photostrips_Database
// ============================================================
async function loadLiveWallPackPrices() {
  const badge = document.getElementById("wallPricingBadge");
  const isConfigured =
    CONFIG.CUSTOM_API_URL &&
    CONFIG.CUSTOM_API_URL.startsWith("http") &&
    !CONFIG.CUSTOM_API_URL.includes("PASTE_YOUR");

  if (!isConfigured) {
    if (badge) badge.textContent = "DEFAULT PRICES";
    return;
  }

  try {
    const res = await fetch(CONFIG.CUSTOM_API_URL);
    const data = await res.json();
    if (!data.ok || !Array.isArray(data.wallPacks)) return;

    data.wallPacks.forEach((row) => {
      const target = WALL_DESIGNS.find((d) => d.packId === String(row.Pack_ID).trim());
      if (!target) return;
      const base = Number(row.Base_Price || target.basePrice);
      const disc = Number(row.Discount_Pct || 0);
      const finalP = Number(row.Final_Price || Math.round(base * (1 - disc / 100)));
      target.basePrice = base;
      target.discountPct = disc;
      target.price = finalP;
      if (row.Pack_Name) target.name = row.Pack_Name;
      if (row.Layout_Spec) target.spec = row.Layout_Spec;
      target.active = String(row.Active).toUpperCase() !== "FALSE";
    });

    if (badge) {
      badge.textContent = "🟢 LIVE SHEET PRICES";
      badge.className = "text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[#A3E635] border-2 border-black";
    }
    renderWallPackCards();
  } catch (err) {
    console.warn("Live wall pack prices unavailable:", err);
  }
}

// ============================================================
// CATEGORY PILLS + SYNCED DROPDOWN (NO CLIPPING)
// ============================================================
function getCategoryStyle(cat, idx) {
  const map = {
    All: { icon: "⭐", color: "bg-[#FACC15]" },
    "Ready Stock (Instant)": { icon: "⚡", color: "bg-[#A3E635]" },
    "Music & Minimalist": { icon: "🎵", color: "bg-[#38BDF8]" },
    "Sci-Fi & Fantasy": { icon: "🕸️", color: "bg-[#FF4DA6]" },
    "Anime And Manga": { icon: "⛩️", color: "bg-[#C084FC]" },
    "Bollywood & Movies": { icon: "🎬", color: "bg-[#FB923C]" },
    "Memes & Hostel": { icon: "🔥", color: "bg-[#2DD4BF]" },
    "Series & Sitcoms": { icon: "📺", color: "bg-[#FDE047]" },
    Gaming: { icon: "🎮", color: "bg-[#818CF8]" }, // <-- Optional custom icon & color
  };
  if (map[cat]) return map[cat];
  const palette = ["bg-[#38BDF8]", "bg-[#FF4DA6]", "bg-[#C084FC]", "bg-[#FB923C]", "bg-[#2DD4BF]"];
  return { icon: "🎨", color: palette[idx % palette.length] };
}

function getAllCategoryNames() {
  return [...new Set(allPosters.map((p) => p.Category.trim()).filter(Boolean))];
}

function renderCategoryPills() {
  const container = document.getElementById("categoryFilters");
  const categories = ["All", "Ready Stock (Instant)", ...getAllCategoryNames()];

  container.innerHTML = categories
    .map((cat, idx) => {
      const isActive = cat === activeCategory;
      const { icon, color } = getCategoryStyle(cat, idx);
      const stateClasses = isActive
        ? `${color} ring-2 ring-black translate-x-[1px] translate-y-[1px] shadow-brutal-sm`
        : `${color} opacity-90 hover:opacity-100 shadow-brutal`;

      return `
        <button onclick="setCategory('${cat.replace(/'/g, "\\'")}')" type="button"
          class="brutal-btn whitespace-nowrap px-3.5 py-1.5 rounded-full border-[2.5px] border-black text-xs font-extrabold uppercase tracking-wide ${stateClasses}">
          <span>${icon}</span>
          <span>${cat}</span>
        </button>`;
    })
    .join("");

  const dropdown = document.getElementById("categoryDropdown");
  if (dropdown) {
    dropdown.innerHTML = categories
      .map((cat) => `<option value="${escapeAttr(cat)}">${cat.toUpperCase()}</option>`)
      .join("");
    dropdown.value = activeCategory;
    dropdown.onchange = (e) => setCategory(e.target.value);
  }
}

function setCategory(cat) {
  activeCategory = cat;
  renderCategoryPills();
  renderPosterGrid();
}

function resetFilters() {
  activeCategory = "All";
  searchQuery = "";
  const input = document.getElementById("searchInput");
  if (input) input.value = "";
  renderCategoryPills();
  renderPosterGrid();
}

// ============================================================
// INDIVIDUAL POSTER GRID
// ============================================================
function getDiscountedPrice(base, discountPct) {
  if (!discountPct || discountPct <= 0) return base;
  return Math.round(base * (1 - discountPct / 100));
}

function hasReadyStock(poster) {
  return poster.A6_Stock > 0 || poster.A4_Stock > 0 || poster.A3_Stock > 0;
}

function renderPosterGrid() {
  const grid = document.getElementById("posterGrid");
  const countEl = document.getElementById("resultCount");

  const filtered = allPosters.filter((p) => {
    if (activeCategory === "Ready Stock (Instant)" && !hasReadyStock(p)) return false;
    if (activeCategory !== "All" && activeCategory !== "Ready Stock (Instant)" && p.Category !== activeCategory) {
      return false;
    }
    if (searchQuery) {
      const hay = `${p.Code} ${p.Title} ${p.Category} ${p.Tags}`.toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }
    return true;
  });

  countEl.textContent = `${filtered.length} POSTERS`;

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="col-span-full bg-white border-2 border-black rounded-2xl p-8 text-center shadow-brutal">
        <p class="font-extrabold text-base">No posters matched your filter.</p>
        <button onclick="resetFilters()" class="mt-3 brutal-btn bg-[#FACC15] border-2 border-black rounded-lg px-4 py-1.5 text-xs font-extrabold uppercase">Show All Posters</button>
      </div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const pA6 = getDiscountedPrice(p.A6_Price, p.Discount);
      const pA4 = getDiscountedPrice(p.A4_Price, p.Discount);
      const pA3 = getDiscountedPrice(p.A3_Price, p.Discount);
      const ready = hasReadyStock(p);

      return `
      <article class="bg-white border-[2.5px] border-black rounded-2xl shadow-brutal overflow-hidden flex flex-col">
        <div class="relative aspect-[3/4] bg-zinc-100 border-b-2 border-black overflow-hidden">
          <img src="${escapeAttr(p.Image_URL)}" alt="${escapeAttr(p.Title)}" loading="lazy"
            onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22533%22><rect width=%22100%25%22 height=%22100%25%22 fill=%22%23f4f4f5%22/><text x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 fill=%22%2371717a%22 font-family=%22sans-serif%22 font-size=%2218%22>${encodeURIComponent(p.Code)}</text></svg>'"
            class="w-full h-full object-cover hover:scale-105 transition-transform duration-200" />
          <span class="absolute top-2 left-2 bg-black text-white px-2 py-0.5 rounded-md text-[10px] font-mono font-bold">${escapeHtml(p.Code)}</span>
          ${ready ? `<span class="absolute top-2 right-2 bg-[#A3E635] text-black border border-black px-2 py-0.5 rounded-md text-[10px] font-extrabold">⚡ READY</span>` : ""}
          ${p.Discount > 0 ? `<span class="absolute bottom-2 left-2 bg-[#EA580C] text-white border border-black px-2 py-0.5 rounded-md text-[10px] font-extrabold">-${p.Discount}% OFF</span>` : ""}
        </div>

        <div class="p-3 flex-1 flex flex-col justify-between gap-2.5">
          <div>
            <p class="text-[10px] font-bold uppercase text-zinc-500 truncate">${escapeHtml(p.Category)}</p>
            <h3 class="text-sm font-extrabold leading-tight line-clamp-2">${escapeHtml(p.Title)}</h3>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            ${renderSizeBtn(p, "A6", pA6, p.A6_Stock)}
            ${renderSizeBtn(p, "A4", pA4, p.A4_Stock)}
            ${renderSizeBtn(p, "A3", pA3, p.A3_Stock)}
          </div>
        </div>
      </article>`;
    })
    .join("");
}

function renderSizeBtn(poster, size, price, stock) {
  const readyDot = stock > 0 ? "⚡" : "";
  return `
    <button onclick="addPosterToCart('${escapeAttr(poster.Code)}','${size}',${price})" type="button"
      class="brutal-btn flex flex-col items-center justify-center bg-[#fffdf5] hover:bg-[#FACC15] border-2 border-black rounded-lg py-1 px-1 text-center">
      <span class="text-[10px] font-extrabold">${size}${readyDot}</span>
      <span class="text-[11px] font-mono font-bold">₹${price}</span>
    </button>`;
}

// ============================================================
// 7 WALL PACK CARDS + INTERACTIVE WALL STUDIO
// ============================================================
function getSlotTint(size) {
  if (size === "A3") return "bg-[#FF4DA6]/35";
  if (size === "A4") return "bg-[#38BDF8]/35";
  return "bg-[#A3E635]/40";
}

function renderMiniSkeleton(design) {
  const boxes = design.slots
    .map((s) => `<div class="absolute ${getSlotTint(s.size)} border border-black rounded-[2px]" style="left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${s.h}%;"></div>`)
    .join("");

  return `
    <div onclick="openWallBuilder(${design.id})"
      class="wall-plaster bg-[#cfc6b9] border-2 border-black rounded-xl p-2.5 h-36 flex items-center justify-center cursor-pointer group overflow-hidden">
      <div class="relative h-full max-w-full transition-transform duration-200 group-hover:scale-[1.03]" style="aspect-ratio:${design.aspect};">
        ${boxes}
      </div>
    </div>`;
}

function renderWallPackCards() {
  const container = document.getElementById("wallPacksGrid");
  container.innerHTML = WALL_DESIGNS.filter((d) => d.active)
    .map((d) => {
      const save = Math.max(0, d.mrp - d.price);
      const discTag = d.discountPct > 0 ? `-${d.discountPct}% EXTRA` : `SAVE ₹${save}`;
      return `
      <div class="${d.cardBg} border-[3px] border-black rounded-2xl p-3.5 shadow-brutal flex flex-col justify-between gap-3">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-1.5">
            <span class="${d.badgeBg} text-black border-2 border-black px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase">#${d.id} • ${d.tag}</span>
            <span class="bg-black text-[#FACC15] px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase">${discTag}</span>
          </div>
          ${renderMiniSkeleton(d)}
          <div>
            <h3 class="text-base font-extrabold leading-snug">${escapeHtml(d.name)}</h3>
            <p class="text-[11px] font-semibold text-zinc-700">${escapeHtml(d.spec)}</p>
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t-2 border-black/15">
          <div>
            <span class="text-xs line-through text-zinc-500 font-mono mr-1">₹${d.mrp}</span>
            <span class="text-lg font-extrabold font-mono">₹${d.price}</span>
          </div>
          <button onclick="openWallBuilder(${d.id})" type="button"
            class="brutal-btn bg-black text-white hover:bg-[#EA580C] border-2 border-black rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase">
            Customize →
          </button>
        </div>
      </div>`;
    })
    .join("");
}

function openWallBuilder(designId) {
  activeWallDesignId = designId;
  studioPlacements = {};
  studioSelectedSlot = 1;
  studioSearchQuery = "";
  studioCategory = "All";
  studioPickerExpanded = false;

  const sInput = document.getElementById("studioSearchInput");
  if (sInput) sInput.value = "";

  populateStudioCategoryDropdown();
  applyStudioPickerWidth();
  renderStudioPackTabs();
  renderStudioAutofillBar();
  renderStudioCanvas();
  renderStudioPosterGrid();
  updateStudioHeaderAndFooter();

  document.getElementById("wallStudioModal").classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}

function closeWallBuilder() {
  document.getElementById("wallStudioModal").classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
}

function getActiveDesign() {
  return WALL_DESIGNS.find((d) => d.id === activeWallDesignId) || WALL_DESIGNS[0];
}

function applyStudioPickerWidth() {
  const sidebar = document.getElementById("studioPickerSidebar");
  const grid = document.getElementById("studioPosterGrid");
  const btn = document.getElementById("toggleStudioPickerWidth");
  if (!sidebar || !grid || !btn) return;

  if (studioPickerExpanded) {
    sidebar.classList.remove("md:w-[360px]", "lg:w-[400px]");
    sidebar.classList.add("md:w-[560px]", "lg:w-[660px]");
    grid.classList.remove("grid-cols-2");
    grid.classList.add("grid-cols-2", "md:grid-cols-3");
    btn.textContent = "⤡ Compact";
  } else {
    sidebar.classList.remove("md:w-[560px]", "lg:w-[660px]");
    sidebar.classList.add("md:w-[360px]", "lg:w-[400px]");
    grid.classList.remove("md:grid-cols-3");
    grid.classList.add("grid-cols-2");
    btn.textContent = "⤢ Expand";
  }
}

function populateStudioCategoryDropdown() {
  const select = document.getElementById("studioCategoryFilter");
  if (!select) return;
  const cats = ["All", "Ready Stock (Instant)", ...getAllCategoryNames()];
  select.innerHTML = cats
    .map((c) => `<option value="${escapeAttr(c)}">${c.toUpperCase()}</option>`)
    .join("");
  select.value = studioCategory;
}

function renderStudioPackTabs() {
  const wrap = document.getElementById("studioPackTabs");
  wrap.innerHTML = WALL_DESIGNS.filter((d) => d.active)
    .map((d) => {
      const active = d.id === activeWallDesignId;
      return `
      <button onclick="openWallBuilder(${d.id})" type="button"
        class="px-2.5 py-1 rounded-full border-2 border-black text-[11px] font-extrabold uppercase ${active ? "bg-[#FF4DA6] text-white" : "bg-white hover:bg-zinc-100"}">
        #${d.id} ${d.tag} • ₹${d.price}
      </button>`;
    })
    .join("");
}

function renderStudioAutofillBar() {
  const wrap = document.getElementById("studioAutofillBar");
  const cats = getAllCategoryNames();
  wrap.innerHTML =
    `<button onclick="autoFillStudio('All')" type="button" class="px-2.5 py-1 rounded-full border-2 border-black bg-[#A3E635] text-[10px] font-extrabold uppercase">⚡ AUTO-FILL ALL</button>` +
    cats
      .map(
        (c) => `
      <button onclick="autoFillStudio('${c.replace(/'/g, "\\'")}')" type="button"
        class="px-2.5 py-1 rounded-full border-2 border-black bg-white hover:bg-[#FACC15] text-[10px] font-extrabold uppercase">
        FILL: ${escapeHtml(c)}
      </button>`
      )
      .join("");
}

function autoFillStudio(cat) {
  const design = getActiveDesign();
  const pool = cat === "All" ? allPosters : allPosters.filter((p) => p.Category === cat);
  if (!pool.length) return;
  design.slots.forEach((slot, idx) => {
    studioPlacements[slot.id] = pool[idx % pool.length];
  });
  renderStudioCanvas();
  updateStudioHeaderAndFooter();
}

function clearStudioWall() {
  studioPlacements = {};
  studioSelectedSlot = 1;
  renderStudioCanvas();
  updateStudioHeaderAndFooter();
}

function setWallBg(hex) {
  const wrap = document.getElementById("studioCanvasWrap");
  if (wrap) wrap.style.backgroundColor = hex;
}

function toggleStudioLabels() {
  studioShowLabels = !studioShowLabels;
  const btn = document.getElementById("toggleLabelsBtn");
  if (btn) btn.textContent = `LABELS: ${studioShowLabels ? "ON" : "OFF"}`;
  renderStudioCanvas();
}

function renderStudioCanvas() {
  const design = getActiveDesign();
  const canvas = document.getElementById("studioCanvas");
  canvas.style.aspectRatio = design.aspect;

  canvas.innerHTML = design.slots
    .map((s) => {
      const placed = studioPlacements[s.id];
      const isSelected = s.id === studioSelectedSlot;
      const ring = isSelected ? "ring-4 ring-[#FF4DA6] z-10" : "border-black/60";
      const badgeColor = s.size === "A3" ? "bg-[#FF4DA6] text-white" : s.size === "A4" ? "bg-[#38BDF8] text-black" : "bg-[#A3E635] text-black";

      return `
      <div onclick="selectStudioSlot(${s.id})"
        class="absolute bg-white border-2 ${ring} rounded-sm shadow-md cursor-pointer overflow-hidden flex items-center justify-center group"
        style="left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${s.h}%;">
        ${
          placed
            ? `
          <img src="${escapeAttr(placed.Image_URL)}" alt="${escapeAttr(placed.Title)}" class="w-full h-full object-cover" />
          <button onclick="event.stopPropagation(); clearStudioSlot(${s.id})" type="button"
            class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100">✕</button>
        `
            : `
          <div class="flex flex-col items-center justify-center gap-1 p-1 text-center">
            <span class="w-6 h-6 rounded-full border-2 border-black ${isSelected ? "bg-[#FF4DA6] text-white" : "bg-white"} flex items-center justify-center text-xs font-extrabold">+</span>
            ${studioShowLabels ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border border-black ${badgeColor}">${s.size}</span>` : ""}
          </div>
        `
        }
      </div>`;
    })
    .join("");

  const slotObj = design.slots.find((s) => s.id === studioSelectedSlot);
  const label = document.getElementById("studioActiveSlotLabel");
  if (label && slotObj) {
    label.textContent = `Spot #${slotObj.id} (${slotObj.size}) — tap any poster below`;
  }
}

function selectStudioSlot(slotId) {
  studioSelectedSlot = slotId;
  renderStudioCanvas();
}

function clearStudioSlot(slotId) {
  delete studioPlacements[slotId];
  studioSelectedSlot = slotId;
  renderStudioCanvas();
  updateStudioHeaderAndFooter();
}

function placePosterInActiveSlot(code) {
  const poster = allPosters.find((p) => p.Code === code);
  if (!poster) return;
  const design = getActiveDesign();
  studioPlacements[studioSelectedSlot] = poster;

  // Automatically advance to next empty slot
  const nextEmpty = design.slots.find((s) => !studioPlacements[s.id]);
  if (nextEmpty) studioSelectedSlot = nextEmpty.id;

  renderStudioCanvas();
  updateStudioHeaderAndFooter();
}

function renderStudioPosterGrid() {
  const grid = document.getElementById("studioPosterGrid");
  const list = allPosters.filter((p) => {
    if (studioCategory === "Ready Stock (Instant)" && !hasReadyStock(p)) return false;
    if (studioCategory !== "All" && studioCategory !== "Ready Stock (Instant)" && p.Category !== studioCategory) {
      return false;
    }
    if (studioSearchQuery) {
      const hay = `${p.Code} ${p.Title} ${p.Category} ${p.Tags}`.toLowerCase();
      if (!hay.includes(studioSearchQuery)) return false;
    }
    return true;
  });

  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-xs font-bold text-zinc-500 py-8">No matching posters.</p>`;
    return;
  }

 grid.innerHTML = list
    .map((p) => {
      const fallbackSvg = `data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22400%22><rect width=%22100%25%22 height=%22100%25%22 fill=%22%23f4f4f5%22/><text x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%2318181b%22 font-family=%22monospace%22 font-size=%2224%22 font-weight=%22bold%22>${encodeURIComponent(p.Code)}</text></svg>`;
      return `
    <button onclick="placePosterInActiveSlot('${escapeAttr(p.Code)}')" type="button"
      style="min-height: 176px;"
      class="min-w-0 w-full text-left bg-white border-2 border-black rounded-xl overflow-hidden shadow-brutal-sm hover:bg-[#FEFCE8] transition-colors flex flex-col">
      <div style="height: 128px; min-height: 128px;" class="w-full bg-zinc-100 border-b-2 border-black overflow-hidden shrink-0">
        <img src="${escapeAttr(p.Image_URL)}" alt="${escapeAttr(p.Title)}" loading="eager"
          onerror="this.onerror=null;this.src='${fallbackSvg}';"
          class="w-full h-full object-cover block" />
      </div>
      <div class="p-2 min-w-0 w-full bg-white flex-1">
        <p class="text-[10px] font-mono font-bold text-zinc-500 truncate">${escapeHtml(p.Code)}</p>
        <p class="text-xs font-extrabold truncate">${escapeHtml(p.Title)}</p>
      </div>
    </button>`;
    })
    .join("");
}

function updateStudioHeaderAndFooter() {
  const design = getActiveDesign();
  const placedCount = Object.keys(studioPlacements).length;
  const totalSlots = design.slots.length;
  const save = Math.max(0, design.mrp - design.price);

  document.getElementById("studioTitle").textContent = design.name;
  document.getElementById("studioSpecBadge").textContent = design.spec;
  document.getElementById("studioSaveBadge").textContent =
    design.discountPct > 0 ? `-${design.discountPct}% OFF • SAVE ₹${save}` : `SAVE ₹${save}`;
  document.getElementById("studioProgressText").textContent = `${placedCount} / ${totalSlots} POSTERS PLACED`;
  document.getElementById("studioMrpText").textContent = `₹${design.mrp}`;
  document.getElementById("studioPriceText").textContent = `₹${design.price}`;
}

function addActiveWallPackToBag() {
  const design = getActiveDesign();
  const placedCount = Object.keys(studioPlacements).length;
  if (placedCount === 0) {
    alert("Place at least 1 poster (or click AUTO-FILL ALL) before adding this Wall Pack to your bag.");
    return;
  }

  const placements = design.slots.map((s) => ({
    slotId: s.id,
    size: s.size,
    code: studioPlacements[s.id]?.Code || "EMPTY",
    title: studioPlacements[s.id]?.Title || "Empty Slot",
  }));

  wallPackCart.push({
    uid: "WP-" + Date.now(),
    packId: design.packId,
    name: design.name,
    price: design.price,
    placedCount,
    totalSlots: design.slots.length,
    placements,
  });

  syncCartUI();
  closeWallBuilder();
  document.getElementById("cartDrawerBackdrop").classList.remove("hidden");
}

// ============================================================
// CART & WHATSAPP CHECKOUT
// ============================================================
function addPosterToCart(code, size, unitPrice) {
  const poster = allPosters.find((p) => p.Code === code);
  if (!poster) return;
  const existing = cart.find((item) => item.code === code && item.size === size);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ code, title: poster.Title, size, unitPrice, qty: 1, image: poster.Image_URL });
  }
  syncCartUI();
}

function updateCartQty(code, size, delta) {
  const item = cart.find((i) => i.code === code && i.size === size);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((i) => !(i.code === code && i.size === size));
  syncCartUI();
}

function removeWallPackFromCart(uid) {
  wallPackCart = wallPackCart.filter((w) => w.uid !== uid);
  syncCartUI();
}

function syncCartUI() {
  const totalCount = cart.reduce((sum, i) => sum + i.qty, 0) + wallPackCart.length;
  const totalPrice =
    cart.reduce((sum, i) => sum + i.qty * i.unitPrice, 0) +
    wallPackCart.reduce((sum, w) => sum + w.price, 0);

  document.getElementById("cartCountBadge").textContent = totalCount;
  document.getElementById("cartTotalText").textContent = `₹${totalPrice}`;

  const list = document.getElementById("cartItemsList");
  if (!totalCount) {
    list.innerHTML = `<p class="text-center text-xs font-bold text-zinc-500 py-10">Your bag is empty. Add posters or customize a Wall Pack!</p>`;
    return;
  }

  const posterRows = cart
    .map(
      (i) => `
    <div class="bg-white border-2 border-black rounded-xl p-2.5 flex items-center gap-3 shadow-brutal-sm">
      <img src="${escapeAttr(i.image)}" class="w-12 h-16 object-cover rounded-md border border-black shrink-0" />
      <div class="flex-1 min-w-0">
        <p class="text-[10px] font-mono font-bold text-zinc-500">${escapeHtml(i.code)} • ${i.size}</p>
        <p class="text-xs font-extrabold truncate">${escapeHtml(i.title)}</p>
        <p class="text-xs font-mono font-bold">₹${i.unitPrice * i.qty}</p>
      </div>
      <div class="flex items-center gap-1.5">
        <button onclick="updateCartQty('${escapeAttr(i.code)}','${i.size}',-1)" class="w-6 h-6 border-2 border-black rounded font-extrabold text-xs">-</button>
        <span class="text-xs font-mono font-bold w-4 text-center">${i.qty}</span>
        <button onclick="updateCartQty('${escapeAttr(i.code)}','${i.size}',1)" class="w-6 h-6 border-2 border-black rounded font-extrabold text-xs">+</button>
      </div>
    </div>`
    )
    .join("");

  const wallRows = wallPackCart
    .map(
      (w) => `
    <div class="bg-[#FEFCE8] border-2 border-black rounded-xl p-3 space-y-1.5 shadow-brutal-sm">
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="bg-black text-[#FACC15] px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase">WALL PACK</span>
          <p class="text-xs font-extrabold mt-0.5">${escapeHtml(w.name)}</p>
          <p class="text-[10px] font-semibold text-zinc-600">${w.placedCount}/${w.totalSlots} slots filled</p>
        </div>
        <div class="text-right">
          <p class="text-sm font-mono font-extrabold">₹${w.price}</p>
          <button onclick="removeWallPackFromCart('${w.uid}')" class="text-[10px] font-bold text-red-600 underline">Remove</button>
        </div>
      </div>
    </div>`
    )
    .join("");

  list.innerHTML = wallRows + posterRows;
}

function checkoutOnWhatsApp() {
  if (!cart.length && !wallPackCart.length) {
    alert("Your bag is empty.");
    return;
  }
  const name = document.getElementById("custName").value.trim();
  const hostel = document.getElementById("custHostel").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const notes = document.getElementById("custNotes").value.trim();

  if (!name || !hostel || !phone) {
    alert("Please fill in your Name, Hostel & Room No., and Phone Number.");
    return;
  }

  const totalPrice =
    cart.reduce((sum, i) => sum + i.qty * i.unitPrice, 0) +
    wallPackCart.reduce((sum, w) => sum + w.price, 0);

  // Build clean, premium, emoji-free WhatsApp message
  let lines = [
    `*ORDER REQUEST — ${CONFIG.BRAND_NAME.toUpperCase()}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `*Customer:* ${name}`,
    `*Location:* ${hostel}`,
    `*Contact:* ${phone}`,
  ];
  if (notes) lines.push(`*Notes:* ${notes}`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`, ``);

  // Prepare counts & summary for Google Sheets logging
  let a6Qty = 0, a4Qty = 0, a3Qty = 0;
  const itemsSummary = [];

  if (cart.length) {
    lines.push(`*INDIVIDUAL PRINTS*`);
    cart.forEach((i, idx) => {
      if (i.size === "A6") a6Qty += i.qty;
      if (i.size === "A4") a4Qty += i.qty;
      if (i.size === "A3") a3Qty += i.qty;
      itemsSummary.push(`${i.code} (${i.title}) - ${i.size} x${i.qty}`);
      lines.push(`${idx + 1}. ${i.title} (${i.code})`);
      lines.push(`    Size: ${i.size}  |  Qty: ${i.qty}  |  ₹${i.unitPrice * i.qty}`);
    });
    lines.push(``);
  }

  if (wallPackCart.length) {
    lines.push(`*CURATED WALL PACKS*`);
    wallPackCart.forEach((w, idx) => {
      const slotList = w.placements
        .filter((s) => s.code !== "EMPTY")
        .map((s) => `#${s.slotId}(${s.size}): ${s.code}`)
        .join(", ");
      itemsSummary.push(`${w.name} [${w.packId}]: ${slotList}`);
      lines.push(`${idx + 1}. ${w.name} [${w.packId}] — ₹${w.price}`);
      if (slotList) lines.push(`    Layout: ${slotList}`);
    });
    lines.push(``);
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`*GRAND TOTAL: ₹${totalPrice}*`);
  if (totalPrice > 149) {
    lines.push(`*FREEBIE:* 3 FREE A6 Prints (In-Stock Collection)`);
    itemsSummary.push(`+ FREEBIE: 3x A6 (In-Stock)`);
  } else if (totalPrice > 99) {
    lines.push(`*FREEBIE:* 2 FREE A6 Prints (In-Stock Collection)`);
    itemsSummary.push(`+ FREEBIE: 2x A6 (In-Stock)`);
  }
  lines.push(`_Campus Delivery • 300 GSM Prints_`);

  // Send order silently to Google Sheets Orders tab
  const orderApiUrl =
    (typeof CONFIG !== "undefined" &&
      CONFIG.ORDER_API_URL &&
      CONFIG.ORDER_API_URL.startsWith("http") &&
      !CONFIG.ORDER_API_URL.includes("PASTE_YOUR"))
      ? CONFIG.ORDER_API_URL
      : "https://script.google.com/macros/s/AKfycbxh59TnS69lZU-ywAUHdT_qOpF99TVwxFMkimwcWuoQy4R1nMIOZfRzROQutnjbJEImFw/exec";

  const sheetPayload = {
    type: "poster_order",
    buyerName: (document.getElementById("custName")?.value.trim() || name || ""),
    hostelRoom: (document.getElementById("custHostel")?.value.trim() || hostel || ""),
    phone: (document.getElementById("custPhone")?.value.trim() || phone || ""),
    note: (document.getElementById("custNotes")?.value.trim() || notes || ""),
    itemsList: Array.isArray(itemsSummary) ? itemsSummary.join("\n") : String(itemsSummary || ""),
    a6Qty: Number(a6Qty) || 0,
    a4Qty: Number(a4Qty) || 0,
    a3Qty: Number(a3Qty) || 0,
    totalInr: Number(totalPrice) || 0,
  };

  console.log("SENDING ORDER TO SHEET:", sheetPayload);

  fetch(orderApiUrl, {
    method: "POST",
    mode: "no-cors",
    keepalive: true,
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(sheetPayload),
  }).catch((err) => console.warn("Order sheet log failed:", err));

  const url = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  window.open(url, "_blank");
}

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
