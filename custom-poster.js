// ============================================================
// pnp — Posters N Polaroids | Custom Photo Poster Studio
// Mobile-first Touch Pinch/Pan/Crop/Rotate + Ref Link + Drive Bake
// ============================================================
(function () {
  if (window.__PNP_CUSTOM_POSTER_INIT__) return;
  window.__PNP_CUSTOM_POSTER_INIT__ = true;

  const FALLBACK_API_URL =
    "https://script.google.com/macros/s/AKfycbymYRFI05U8uD4cMwTqpTj8NnmqJVHPhvjLUAoy5YW60cFZ5b0A04w7nNfCzd5j5cQn/exec";
  const FALLBACK_WHATSAPP = "918384835221";
  const MASTER_PRICING_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTgb2sWQLvimf7AiYrVNu0ibLbvaSwwtnJaXzNaOcK4exsG5s0Qus-iw-6rrD8TRJLGu93sxeMT8jHV/pub?gid=0&single=true&output=csv";

  const PAPER_SIZES = {
    A6: { label: "A6", cm: "10.5 × 14.8 cm", wPx: 1240, hPx: 1748, inchW: 4.13, inchH: 5.83, price: 15 },
    A4: { label: "A4", cm: "21 × 29.7 cm", wPx: 1754, hPx: 2480, inchW: 8.27, inchH: 11.69, price: 39 },
    A3: { label: "A3", cm: "29.7 × 42 cm", wPx: 2100, hPx: 2970, inchW: 11.69, inchH: 16.54, price: 69 },
  };

  const FILTERS = [
    { id: "none", label: "Original", css: "none" },
    { id: "vivid", label: "Crisp Pop", css: "contrast(1.1) saturate(1.24) brightness(1.02)" },
    { id: "vintage", label: "Vintage", css: "sepia(0.28) contrast(1.06) saturate(1.15)" },
    { id: "bw", label: "B&W Film", css: "grayscale(1) contrast(1.22) brightness(1.03)" },
    { id: "moody", label: "Moody", css: "contrast(1.18) brightness(0.94) saturate(0.88)" },
  ];

  const BORDERS = [
    { id: "none", label: "Full Bleed", color: null, pct: 0 },
    { id: "white", label: "White Frame", color: "#FFFFFF", pct: 0.045 },
    { id: "black", label: "Black Frame", color: "#111111", pct: 0.045 },
  ];

  // Session draft cache so customers can click "Re-Edit" in the bag
  window.__pnpCustomPosterDrafts = window.__pnpCustomPosterDrafts || {};

  const cpState = {
    img: null,
    fileName: "",
    refLink: "",             // Optional pasted reference URL (Pinterest / Drive / Insta / etc.)
    size: "A4",
    orientation: "portrait", // portrait | landscape
    fitMode: "cover",        // cover (Fill & Crop) | contain (Fit Full)
    fitBg: "blur",           // blur | white | black
    borderId: "none",        // none | white | black
    filterId: "none",
    zoom: 1,                 // 0.5 .. 3.5
    panX: 0,                 // normalized by frame width
    panY: 0,                 // normalized by frame height
    rot90: 0,                // 0, 90, 180, 270
    straighten: 0,           // -45 .. 45 degrees
    flipX: false,
    showGrid: true,
    qty: 1,
    uploading: false,
    editingBagId: null,      // if re-editing an existing bag item
  };

  let rafId = null;
  let pointers = new Map();
  let gestureAnchor = null;
  let isDragging = false;

  function getApiUrl() {
    if (typeof CONFIG !== "undefined" && CONFIG.CUSTOM_API_URL && CONFIG.CUSTOM_API_URL.startsWith("http")) {
      return CONFIG.CUSTOM_API_URL;
    }
    return FALLBACK_API_URL;
  }

  function getWhatsAppNumber() {
    if (typeof CONFIG !== "undefined" && CONFIG.WHATSAPP_NUMBER) return CONFIG.WHATSAPP_NUMBER;
    return FALLBACK_WHATSAPP;
  }

  function cleanNum(val, fallback) {
    const s = String(val ?? "").replace(/[^\d.-]/g, "");
    const n = Number(s);
    return s !== "" && Number.isFinite(n) ? n : fallback;
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function normalizeRefLink(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(s)) return `https://${s}`;
    return s;
  }

  function safeHttpUrl(raw) {
    const s = String(raw || "").trim();
    return /^https?:\/\//i.test(s) ? s : "";
  }

  function hasValidRefLink() {
    const link = normalizeRefLink(cpState.refLink);
    return /^https?:\/\/.+\..+/i.test(link);
  }

  function openWhatsAppReliable(waUrl) {
    // Browsers often block window.open(..., "_blank") after an async Drive upload await.
    // Try opening a tab first; if blocked, redirect current page directly so WhatsApp always opens.
    let popup = null;
    try {
      popup = window.open(waUrl, "_blank", "noopener");
    } catch (_) {
      popup = null;
    }
    if (!popup || popup.closed || typeof popup.closed === "undefined") {
      window.location.href = waUrl;
    }
  }

  // ------------------------------------------------------------
  // 1. LIVE PRICING SYNC (Master_Pricing CSV)
  // ------------------------------------------------------------
  async function syncCustomPosterPrices() {
    try {
      const res = await fetch(MASTER_PRICING_CSV_URL);
      if (!res.ok) return;
      const text = await res.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return;
      const parseRow = (line) => {
        const out = [];
        let cur = "", inQ = false;
        for (let j = 0; j < line.length; j++) {
          const ch = line[j];
          if (inQ) {
            if (ch === '"' && line[j + 1] === '"') { cur += '"'; j++; }
            else if (ch === '"') inQ = false;
            else cur += ch;
          } else if (ch === '"') inQ = true;
          else if (ch === ",") { out.push(cur.trim()); cur = ""; }
          else cur += ch;
        }
        out.push(cur.trim());
        return out;
      };
      const headers = parseRow(lines[0]);
      const keyIdx = headers.indexOf("Item_Key");
      const finalIdx = headers.indexOf("Final_Price");
      const baseIdx = headers.indexOf("Base_Price");
      const discIdx = headers.indexOf("Discount_Pct");
      if (keyIdx === -1) return;

      for (let i = 1; i < lines.length; i++) {
        const cols = parseRow(lines[i]);
        const get = (idx) => (idx >= 0 && cols[idx] !== undefined ? cols[idx] : "");
        const k = get(keyIdx);
        const base = cleanNum(get(baseIdx), 0);
        const disc = cleanNum(get(discIdx), 0);
        const fin = cleanNum(get(finalIdx), 0) || Math.round(base * (1 - disc / 100));
        if (k === "poster_A6" && fin > 0) PAPER_SIZES.A6.price = fin;
        if (k === "poster_A4" && fin > 0) PAPER_SIZES.A4.price = fin;
        if (k === "poster_A3" && fin > 0) PAPER_SIZES.A3.price = fin;
      }
      updatePriceAndButtonsUI();
    } catch (_) {
      // Keep default prices silently
    }
  }

  // ------------------------------------------------------------
  // 2. INJECT STYLES, ENTRY BUTTONS & MODAL DOM
  // ------------------------------------------------------------
  function injectStyles() {
    if (document.getElementById("pnpCustomPosterStyles")) return;
    const style = document.createElement("style");
    style.id = "pnpCustomPosterStyles";
    style.textContent = `
      #pnpCpModal {
        height: 100vh;
        height: 100dvh;
      }
      #pnpCpStage {
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        cursor: grab;
      }
      #pnpCpStage:active { cursor: grabbing; }
      #pnpCpControls {
        -webkit-overflow-scrolling: touch;
      }
      input[type="range"].pnp-cp-range {
        accent-color: #EA580C;
        cursor: pointer;
      }
      @keyframes pnpCpPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.03); }
      }
      .pnp-cp-cta-glow {
        animation: pnpCpPulse 2.4s ease-in-out infinite;
      }
    `;
    document.head.appendChild(style);
  }

  function injectEntryButtons() {
    if (document.getElementById("pnpOpenCustomPosterBarBtn")) return;

    // 1) Inject into Browse Posters action row (next to RESET FILTERS)
    const resetBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      /reset filters/i.test(b.textContent || "")
    );
    if (resetBtn && resetBtn.parentElement) {
      const btn = document.createElement("button");
      btn.id = "pnpOpenCustomPosterBarBtn";
      btn.type = "button";
      btn.className =
        "brutal-btn pnp-cp-cta-glow bg-[#FF4DA6] hover:bg-[#FACC15] text-white hover:text-black border-2 border-black rounded-lg px-3 py-1.5 text-[11px] sm:text-xs font-extrabold uppercase shadow-brutal-sm inline-flex items-center gap-1.5";
      btn.innerHTML = `<span>📸</span><span>+ Custom Photo Poster</span>`;
      btn.addEventListener("click", () => window.openCustomPosterStudio());
      resetBtn.parentElement.insertBefore(btn, resetBtn.parentElement.firstChild);
    }

    // 2) Inject prominent compact banner right above #posterGrid so mobile users see it immediately
    const posterGrid = document.getElementById("posterGrid");
    if (posterGrid && posterGrid.parentElement && !document.getElementById("pnpCustomPosterBanner")) {
      const banner = document.createElement("div");
      banner.id = "pnpCustomPosterBanner";
      banner.className =
        "mb-3 sm:mb-4 bg-[#FEFCE8] border-[2.5px] border-black rounded-2xl p-3 sm:p-3.5 shadow-brutal-sm flex flex-wrap items-center justify-between gap-2.5";
      banner.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-9 h-9 rounded-xl bg-[#FF4DA6] text-white border-2 border-black flex items-center justify-center text-base shrink-0">📸</span>
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-extrabold leading-tight">Want Your Own Photo or Reference Poster?</p>
            <p class="text-[10px] sm:text-xs font-semibold text-zinc-700 leading-snug">Upload any photo (Zoom, Crop, Rotate) OR paste a link • A6 / A4 / A3</p>
          </div>
        </div>
        <button type="button" id="pnpBannerOpenCpBtn"
          class="brutal-btn bg-[#111111] hover:bg-[#EA580C] text-[#FACC15] hover:text-white border-2 border-black rounded-xl px-3.5 py-2 text-[11px] sm:text-xs font-extrabold uppercase shadow-brutal-sm shrink-0">
          ✨ Create Custom Poster →
        </button>
      `;
      posterGrid.parentElement.insertBefore(banner, posterGrid);
      document.getElementById("pnpBannerOpenCpBtn")?.addEventListener("click", () => window.openCustomPosterStudio());
    }
  }

  function injectModalHTML() {
    if (document.getElementById("pnpCpBackdrop")) return;
    const wrap = document.createElement("div");
    wrap.id = "pnpCpBackdrop";
    wrap.className = "fixed inset-0 z-[80] hidden bg-black/70 backdrop-blur-sm flex items-center justify-center sm:p-3";
    wrap.innerHTML = `
      <div id="pnpCpModal" class="bg-[#fffdf5] w-full max-w-5xl sm:max-h-[94dvh] sm:rounded-2xl sm:border-[3px] border-black shadow-brutal flex flex-col overflow-hidden">
        <!-- Sticky Top Header -->
        <div class="bg-[#3B1605] text-[#F7CFA0] px-3.5 sm:px-5 py-2.5 sm:py-3 border-b-[3px] border-black flex items-center justify-between gap-2 shrink-0">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="bg-[#FF4DA6] text-white border border-black px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-mono font-extrabold uppercase">CUSTOM STUDIO</span>
              <h2 class="text-sm sm:text-base font-extrabold truncate">Custom Photo / Link Poster Studio</h2>
            </div>
            <p class="text-[10px] text-[#F7CFA0]/80 hidden sm:block">Upload &amp; crop your photo OR paste any Pinterest / Drive / Insta poster link</p>
          </div>
          <button id="pnpCpCloseBtn" type="button" class="bg-[#F7CFA0] text-[#3B1605] border-2 border-black px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0">✕ Close</button>
        </div>

        <!-- Main Body: Mobile Stacked (Preview Top + Scroll Controls Bottom) / Desktop 2-Column -->
        <div class="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <!-- LEFT / TOP: Dynamic Live Canvas Stage -->
          <div class="md:w-[52%] bg-[#e6dfd5] border-b-[3px] md:border-b-0 md:border-r-[3px] border-black flex flex-col shrink-0 md:shrink md:min-h-0">
            <!-- Stage Mini Toolbar -->
            <div class="bg-[#F5EFE6] border-b-2 border-black px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] font-mono font-bold shrink-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span id="pnpCpSpecPill" class="bg-black text-[#FACC15] px-2 py-0.5 rounded uppercase">A4 • 21 × 29.7 cm</span>
                <span id="pnpCpDpiPill" class="bg-white border border-black px-2 py-0.5 rounded">Upload or paste link</span>
              </div>
              <div class="flex items-center gap-1">
                <button id="pnpCpGridToggle" type="button" class="px-2 py-0.5 rounded border border-black bg-[#FACC15] text-[9px] font-extrabold uppercase">Grid: ON</button>
                <button id="pnpCpResetViewBtn" type="button" class="px-2 py-0.5 rounded border border-black bg-white hover:bg-[#FEFCE8] text-[9px] font-extrabold uppercase">⌖ Reset</button>
              </div>
            </div>

            <!-- Interactive Touch Canvas Area -->
            <div class="relative flex-1 min-h-[215px] max-h-[38dvh] md:max-h-none flex items-center justify-center p-3 sm:p-5 overflow-hidden"
                 style="background-image: radial-gradient(rgba(0,0,0,0.08) 1px, transparent 0); background-size: 14px 14px;">
              <div id="pnpCpFrameBox" class="relative shadow-[0_14px_34px_rgba(0,0,0,0.35)] border-2 border-black bg-white overflow-hidden"
                   style="aspect-ratio: 105 / 148; height: 100%; max-height: 100%; max-width: 100%;">
                <canvas id="pnpCpStage" class="block w-full h-full"></canvas>

                <!-- Empty State Overlay (When no photo uploaded yet) -->
                <div id="pnpCpEmptyOverlay" class="absolute inset-0 bg-[#fffdf5]/95 flex flex-col items-center justify-center p-4 text-center gap-2 cursor-pointer">
                  <div class="w-12 h-12 rounded-2xl bg-[#FACC15] border-2 border-black shadow-brutal-sm flex items-center justify-center text-2xl">📸</div>
                  <p class="text-xs sm:text-sm font-extrabold">Tap to Upload Your Photo</p>
                  <p class="text-[10px] font-semibold text-zinc-600 max-w-[205px]">JPG, PNG, or WEBP • Or paste a poster reference link below</p>
                  <span class="bg-black text-[#FACC15] px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase">Choose Image</span>
                </div>

                <!-- Reference Link Overlay (Shown when link pasted & no photo uploaded) -->
                <div id="pnpCpLinkPreviewOverlay" class="hidden absolute inset-0 bg-[#F4FCE3] flex flex-col items-center justify-center p-4 text-center gap-2">
                  <div class="w-12 h-12 rounded-2xl bg-[#A3E635] border-2 border-black shadow-brutal-sm flex items-center justify-center text-2xl">🔗</div>
                  <span class="bg-black text-[#A3E635] px-2 py-0.5 rounded text-[9px] font-mono font-extrabold uppercase">REFERENCE LINK READY</span>
                  <p id="pnpCpLinkOverlayUrl" class="text-[10px] font-mono font-bold text-zinc-800 bg-white border border-black rounded-lg px-2.5 py-1.5 max-w-full break-all line-clamp-3"></p>
                  <p class="text-[10px] font-semibold text-zinc-700 max-w-[205px]">We will print from your pasted link — or tap <strong>Upload Photo</strong> to crop manually.</p>
                </div>
              </div>
            </div>

            <!-- Bottom Stage Hint / Quick Actions -->
            <div class="bg-[#fffdf5] border-t-2 border-black px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] font-mono shrink-0">
              <span class="font-bold text-zinc-700 truncate">👆 Drag to crop • 🤏 Pinch/scroll to zoom</span>
              <button id="pnpCpPreviewDlBtn" type="button" class="underline font-extrabold text-[#3B1605] hover:text-[#EA580C] shrink-0">⬇ Save Preview</button>
            </div>
          </div>

          <!-- RIGHT / BOTTOM: Scrollable Controls -->
          <div id="pnpCpControls" class="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-white">
            <input id="pnpCpFileInput" type="file" accept="image/*" class="hidden" />

            <!-- Option A: Upload / Dynamic Change Photo -->
            <div class="flex items-center gap-2">
              <button id="pnpCpUploadBtn" type="button" class="brutal-btn flex-1 bg-[#111111] hover:bg-[#3B1605] text-white border-2 border-black rounded-xl py-2.5 px-3 text-xs font-extrabold uppercase shadow-brutal-sm">
                ⬆ Upload Photo
              </button>
              <button id="pnpCpOriPortrait" type="button" data-ori="portrait" class="pnp-cp-ori-btn brutal-btn px-2.5 py-2.5 rounded-xl border-2 border-black text-[10px] font-extrabold uppercase bg-[#FACC15]">▯ Portrait</button>
              <button id="pnpCpOriLandscape" type="button" data-ori="landscape" class="pnp-cp-ori-btn brutal-btn px-2.5 py-2.5 rounded-xl border-2 border-black text-[10px] font-extrabold uppercase bg-white">▭ Landscape</button>
            </div>

            <!-- Option B: Paste Reference Poster Link -->
            <div class="bg-[#F4FCE3] border-2 border-black rounded-xl p-2.5 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <label for="pnpCpRefLinkInput" class="text-[10px] font-extrabold uppercase text-zinc-800">
                  🔗 Or Paste Poster Reference Link (Pinterest / Drive / Insta)
                </label>
                <button type="button" id="pnpCpClearRefLinkBtn" class="hidden text-[10px] font-mono font-bold underline text-red-700">Clear</button>
              </div>
              <input id="pnpCpRefLinkInput" type="url" placeholder="https://pin.it/... or https://drive.google.com/..."
                class="w-full bg-white border-2 border-black rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold focus:bg-[#FEFCE8] focus:outline-none" />
            </div>

            <!-- Size Picker (Live Synced Prices) -->
            <div class="space-y-1.5">
              <label class="block text-[10px] font-extrabold uppercase text-zinc-700">1. Choose Poster Size (300 GSM Print)</label>
              <div class="grid grid-cols-3 gap-2" id="pnpCpSizeBtns">
                <button type="button" data-size="A6" class="pnp-cp-size-btn brutal-btn border-2 border-black rounded-xl py-2 px-1.5 text-center bg-white">
                  <div class="text-xs font-extrabold">A6</div>
                  <div class="text-[9px] font-mono text-zinc-600">10.5×14.8cm</div>
                  <div class="text-xs font-mono font-extrabold mt-0.5" data-price-for="A6">₹15</div>
                </button>
                <button type="button" data-size="A4" class="pnp-cp-size-btn brutal-btn border-2 border-black rounded-xl py-2 px-1.5 text-center bg-[#FACC15] shadow-brutal-sm">
                  <div class="text-xs font-extrabold">A4</div>
                  <div class="text-[9px] font-mono text-zinc-700">21×29.7cm</div>
                  <div class="text-xs font-mono font-extrabold mt-0.5" data-price-for="A4">₹39</div>
                </button>
                <button type="button" data-size="A3" class="pnp-cp-size-btn brutal-btn border-2 border-black rounded-xl py-2 px-1.5 text-center bg-white">
                  <div class="text-xs font-extrabold">A3</div>
                  <div class="text-[9px] font-mono text-zinc-600">29.7×42cm</div>
                  <div class="text-xs font-mono font-extrabold mt-0.5" data-price-for="A3">₹69</div>
                </button>
              </div>
            </div>

            <!-- Zoom, Crop Mode & Rotate Controls -->
            <div class="bg-[#fffdf5] border-2 border-black rounded-xl p-3 space-y-2.5">
              <!-- Fit / Crop Mode -->
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <span class="text-[10px] font-extrabold uppercase text-zinc-700">2. Crop &amp; Fit</span>
                <div class="flex items-center gap-1">
                  <button type="button" data-fit="cover" class="pnp-cp-fit-btn brutal-btn px-2.5 py-1 rounded-lg border-2 border-black text-[10px] font-extrabold uppercase bg-[#A3E635]">⤢ Fill &amp; Crop</button>
                  <button type="button" data-fit="contain" class="pnp-cp-fit-btn brutal-btn px-2.5 py-1 rounded-lg border-2 border-black text-[10px] font-extrabold uppercase bg-white">✓ Fit Full</button>
                </div>
              </div>

              <!-- Fit Full Backdrop Picker (only shown in Fit Full mode) -->
              <div id="pnpCpFitBgRow" class="hidden flex items-center justify-between gap-2 pt-1 border-t border-black/10">
                <span class="text-[10px] font-bold uppercase text-zinc-600">Empty Space Fill</span>
                <div class="flex items-center gap-1">
                  <button type="button" data-fitbg="blur" class="pnp-cp-fitbg-btn px-2 py-0.5 rounded border border-black text-[10px] font-extrabold bg-black text-[#FACC15]">Blur</button>
                  <button type="button" data-fitbg="white" class="pnp-cp-fitbg-btn px-2 py-0.5 rounded border border-black text-[10px] font-extrabold bg-white">White</button>
                  <button type="button" data-fitbg="black" class="pnp-cp-fitbg-btn px-2 py-0.5 rounded border border-black text-[10px] font-extrabold bg-white">Black</button>
                </div>
              </div>

              <!-- Zoom Slider -->
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-extrabold uppercase w-12 shrink-0">Zoom</span>
                <button id="pnpCpZoomOutBtn" type="button" class="w-7 h-7 rounded-lg border-2 border-black font-extrabold bg-white text-sm leading-none shrink-0">-</button>
                <input id="pnpCpZoomSlider" type="range" min="50" max="350" step="1" value="100" class="flex-1 pnp-cp-range" />
                <button id="pnpCpZoomInBtn" type="button" class="w-7 h-7 rounded-lg border-2 border-black font-extrabold bg-white text-sm leading-none shrink-0">+</button>
                <span id="pnpCpZoomVal" class="font-mono text-[10px] font-extrabold w-9 text-right shrink-0">100%</span>
              </div>

              <!-- Rotate & Straighten -->
              <div class="space-y-2 pt-1.5 border-t border-black/15">
                <div class="flex items-center justify-between gap-1.5">
                  <span class="text-[10px] font-extrabold uppercase text-zinc-700">Rotate &amp; Flip</span>
                  <div class="flex items-center gap-1">
                    <button id="pnpCpRotLeftBtn" type="button" class="brutal-btn px-2 py-1 rounded-lg border-2 border-black bg-[#FACC15] text-[10px] font-mono font-extrabold">↺ -90°</button>
                    <button id="pnpCpRotRightBtn" type="button" class="brutal-btn px-2 py-1 rounded-lg border-2 border-black bg-[#FACC15] text-[10px] font-mono font-extrabold">↻ +90°</button>
                    <button id="pnpCpFlipBtn" type="button" class="brutal-btn px-2 py-1 rounded-lg border-2 border-black bg-white text-[10px] font-extrabold">⇄ Flip</button>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[10px] font-bold uppercase text-zinc-600 w-16 shrink-0">Straighten</span>
                  <input id="pnpCpStraightenSlider" type="range" min="-45" max="45" step="1" value="0" class="flex-1 pnp-cp-range" />
                  <span id="pnpCpStraightenVal" class="font-mono text-[10px] font-extrabold w-8 text-right shrink-0">0°</span>
                </div>
              </div>
            </div>

            <!-- Frame Border & Filters -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div class="space-y-1">
                <span class="text-[10px] font-extrabold uppercase text-zinc-700 block">3. Poster Border</span>
                <div id="pnpCpBorderBtns" class="flex flex-wrap gap-1"></div>
              </div>
              <div class="space-y-1">
                <span class="text-[10px] font-extrabold uppercase text-zinc-700 block">4. Color Filter</span>
                <div id="pnpCpFilterBtns" class="flex flex-wrap gap-1"></div>
              </div>
            </div>

            <!-- Quantity & Direct Order Details Toggle -->
            <div class="flex items-center justify-between gap-2 pt-2 border-t-2 border-black/15">
              <div class="flex items-center gap-2">
                <span class="text-xs font-extrabold uppercase text-zinc-700">Qty</span>
                <button id="pnpCpQtyMinus" type="button" class="w-7 h-7 rounded-lg border-2 border-black font-extrabold bg-white">-</button>
                <span id="pnpCpQtyVal" class="font-mono font-extrabold text-sm w-6 text-center">1</span>
                <button id="pnpCpQtyPlus" type="button" class="w-7 h-7 rounded-lg border-2 border-black font-extrabold bg-white">+</button>
              </div>
              <div class="text-right">
                <span class="text-[9px] font-mono font-bold text-zinc-500 block uppercase">Custom Poster Total</span>
                <span id="pnpCpTotalText" class="text-xl font-mono font-extrabold">₹39</span>
              </div>
            </div>

            <!-- Quick Customer Details (Optional for Direct WhatsApp Order) -->
            <details id="pnpCpDirectDetails" class="bg-[#F4FCE3] border-2 border-black rounded-xl p-2.5">
              <summary class="text-[11px] font-extrabold uppercase cursor-pointer select-none">
                ⚡ Direct WhatsApp Order (Optional — or just Add to Bag)
              </summary>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5">
                <input id="pnpCpCustName" type="text" placeholder="Your Name *" class="bg-white border-2 border-black rounded-lg px-2.5 py-1.5 text-xs font-semibold" />
                <input id="pnpCpCustHostel" type="text" placeholder="Hostel &amp; Room No. *" class="bg-white border-2 border-black rounded-lg px-2.5 py-1.5 text-xs font-semibold" />
                <input id="pnpCpCustPhone" type="tel" placeholder="Phone Number *" class="bg-white border-2 border-black rounded-lg px-2.5 py-1.5 text-xs font-semibold" />
                <input id="pnpCpCustNotes" type="text" placeholder="Notes (Matte / Glossy)" class="bg-white border-2 border-black rounded-lg px-2.5 py-1.5 text-xs font-semibold" />
              </div>
            </details>

            <!-- Upload Progress Status (Supports Action Link Button) -->
            <div id="pnpCpStatusBox" class="hidden bg-black text-[#FACC15] border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold flex flex-wrap items-center justify-between gap-2">
              <span id="pnpCpStatusMsg" class="flex-1 min-w-[160px]">Preparing high-res print file...</span>
              <span id="pnpCpStatusAction"></span>
            </div>
          </div>
        </div>

        <!-- Sticky Bottom CTA Bar (Always Reachable on Mobile) -->
        <div class="bg-[#fffdf5] border-t-[3px] border-black px-3.5 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button id="pnpCpAddBagBtn" type="button" class="brutal-btn flex-1 min-w-[145px] bg-[#A3E635] hover:bg-[#FACC15] text-black border-2 border-black rounded-xl py-2.5 px-3 text-xs sm:text-sm font-extrabold uppercase shadow-brutal-sm">
            ☁ Save to Drive &amp; Add to Bag
          </button>
          <button id="pnpCpDirectWaBtn" type="button" class="brutal-btn flex-1 min-w-[145px] bg-[#22C55E] hover:bg-[#16A34A] text-black border-2 border-black rounded-xl py-2.5 px-3 text-xs sm:text-sm font-extrabold uppercase shadow-brutal-sm">
            💬 Order Now on WhatsApp →
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
  }

  // ------------------------------------------------------------
  // 3. EXACT WYSIWYG CANVAS ENGINE (PREVIEW + PRINT BAKE)
  // ------------------------------------------------------------
  function getFrameDimensions(forPrint) {
    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    if (forPrint) {
      return cpState.orientation === "landscape"
        ? { w: spec.hPx, h: spec.wPx }
        : { w: spec.wPx, h: spec.hPx };
    }
    return cpState.orientation === "landscape" ? { w: 740, h: 525 } : { w: 525, h: 740 };
  }

  function getEffectiveRotatedImgDims(img) {
    const swap = cpState.rot90 % 180 !== 0;
    return {
      iw: swap ? img.naturalHeight : img.naturalWidth,
      ih: swap ? img.naturalWidth : img.naturalHeight,
    };
  }

  function renderPosterToCanvas(ctx, W, H, forPrint) {
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    const border = BORDERS.find((b) => b.id === cpState.borderId) || BORDERS[0];
    const pad = Math.round(Math.min(W, H) * border.pct);
    const ix = pad;
    const iy = pad;
    const iwBox = W - pad * 2;
    const ihBox = H - pad * 2;

    // Outer frame fill
    ctx.fillStyle = border.color || "#18181B";
    ctx.fillRect(0, 0, W, H);

    // Clip to inner image area
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iwBox, ihBox);
    ctx.clip();

    if (!cpState.img) {
      ctx.fillStyle = "#f4f4f5";
      ctx.fillRect(ix, iy, iwBox, ihBox);
      ctx.restore();
      ctx.restore();
      return;
    }

    const filterCss = (FILTERS.find((f) => f.id === cpState.filterId) || FILTERS[0]).css;
    const { iw, ih } = getEffectiveRotatedImgDims(cpState.img);
    const totalRad = ((cpState.rot90 + cpState.straighten) * Math.PI) / 180;
    const cx = ix + iwBox / 2;
    const cy = iy + ihBox / 2;

    // Background fill when using Fit Full (contain) or zoomed below 100%
    if (cpState.fitBg === "white") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(ix, iy, iwBox, ihBox);
    } else if (cpState.fitBg === "black") {
      ctx.fillStyle = "#111111";
      ctx.fillRect(ix, iy, iwBox, ihBox);
    } else {
      const bgScale = Math.max(iwBox / iw, ihBox / ih) * 1.12;
      ctx.save();
      const blurPx = forPrint ? Math.round(W * 0.025) : 18;
      ctx.filter = `blur(${blurPx}px) brightness(0.68) saturate(1.15)` + (filterCss !== "none" ? ` ${filterCss}` : "");
      ctx.translate(cx, cy);
      ctx.rotate(totalRad);
      if (cpState.flipX) ctx.scale(-1, 1);
      ctx.scale(bgScale, bgScale);
      ctx.drawImage(cpState.img, -cpState.img.naturalWidth / 2, -cpState.img.naturalHeight / 2);
      ctx.restore();
    }

    // Main photo with exact zoom, pan, rotation, straighten, flip & filter
    const baseScale =
      cpState.fitMode === "contain" ? Math.min(iwBox / iw, ihBox / ih) : Math.max(iwBox / iw, ihBox / ih);
    const scale = baseScale * cpState.zoom;

    ctx.save();
    ctx.filter = filterCss;
    ctx.translate(cx + cpState.panX * iwBox, cy + cpState.panY * ihBox);
    ctx.rotate(totalRad);
    if (cpState.flipX) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cpState.img, -cpState.img.naturalWidth / 2, -cpState.img.naturalHeight / 2);
    ctx.restore();

    // Rule-of-thirds crop guide (PREVIEW ONLY — never baked into print)
    if (!forPrint && cpState.showGrid) {
      ctx.strokeStyle = isDragging ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.32)";
      ctx.lineWidth = Math.max(1, W / 420);
      for (let g = 1; g <= 2; g++) {
        const gx = ix + (iwBox * g) / 3;
        const gy = iy + (ihBox * g) / 3;
        ctx.beginPath();
        ctx.moveTo(gx, iy);
        ctx.lineTo(gx, iy + ihBox);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix, gy);
        ctx.lineTo(ix + iwBox, gy);
        ctx.stroke();
      }
    }

    ctx.restore(); // inner clip
    ctx.restore();
  }

  function scheduleRedraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      redrawPreview();
    });
  }

  function redrawPreview() {
    const cv = document.getElementById("pnpCpStage");
    const box = document.getElementById("pnpCpFrameBox");
    if (!cv || !box) return;

    const { w, h } = getFrameDimensions(false);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    box.style.aspectRatio = cpState.orientation === "landscape" ? "148 / 105" : "105 / 148";

    const ctx = cv.getContext("2d");
    renderPosterToCanvas(ctx, w, h, false);
    updateDpiBadge();
  }

  function updateDpiBadge() {
    const el = document.getElementById("pnpCpDpiPill");
    if (!el) return;
    if (!cpState.img) {
      if (hasValidRefLink()) {
        el.textContent = "🔗 Reference Link Ready";
        el.className = "bg-[#A3E635] text-black border border-black px-2 py-0.5 rounded";
      } else {
        el.textContent = "Upload or paste link";
        el.className = "bg-white border border-black px-2 py-0.5 rounded";
      }
      return;
    }
    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    const { iw, ih } = getEffectiveRotatedImgDims(cpState.img);
    const printInW = cpState.orientation === "landscape" ? spec.inchH : spec.inchW;
    const printInH = cpState.orientation === "landscape" ? spec.inchW : spec.inchH;
    const basePxPerInch =
      cpState.fitMode === "contain"
        ? Math.max(iw / printInW, ih / printInH)
        : Math.min(iw / printInW, ih / printInH);
    const effectiveDpi = Math.round(basePxPerInch / Math.max(cpState.zoom, 0.5));

    if (effectiveDpi >= 150) {
      el.textContent = `🟢 Crisp Print (${effectiveDpi} DPI)`;
      el.className = "bg-[#A3E635] text-black border border-black px-2 py-0.5 rounded";
    } else if (effectiveDpi >= 95) {
      el.textContent = `🟡 Good Print (${effectiveDpi} DPI)`;
      el.className = "bg-[#FACC15] text-black border border-black px-2 py-0.5 rounded";
    } else {
      el.textContent = `🔴 Low Res (${effectiveDpi} DPI — Zoom out)`;
      el.className = "bg-[#FB923C] text-black border border-black px-2 py-0.5 rounded";
    }
  }

  function bakeHighResJpeg() {
    const { w, h } = getFrameDimensions(true);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    renderPosterToCanvas(ctx, w, h, true);
    return cv.toDataURL("image/jpeg", 0.92);
  }

  function bakeBagThumbnail() {
    const w = cpState.orientation === "landscape" ? 320 : 226;
    const h = cpState.orientation === "landscape" ? 226 : 320;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    renderPosterToCanvas(ctx, w, h, true);
    return cv.toDataURL("image/jpeg", 0.72);
  }

  // ------------------------------------------------------------
  // 4. MULTI-TOUCH PINCH / PAN + WHEEL GESTURES (MOBILE & DESKTOP)
  // ------------------------------------------------------------
  function bindStageGestures() {
    const stage = document.getElementById("pnpCpStage");
    if (!stage) return;

    const getBoxRect = () => stage.getBoundingClientRect();

    stage.addEventListener("pointerdown", (e) => {
      if (!cpState.img) {
        document.getElementById("pnpCpFileInput")?.click();
        return;
      }
      stage.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      isDragging = true;

      if (pointers.size === 1) {
        gestureAnchor = {
          mode: "pan",
          x: e.clientX,
          y: e.clientY,
          panX: cpState.panX,
          panY: cpState.panY,
        };
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        gestureAnchor = {
          mode: "pinch",
          dist,
          midX,
          midY,
          zoom: cpState.zoom,
          panX: cpState.panX,
          panY: cpState.panY,
        };
      }
      scheduleRedraw();
    });

    stage.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId) || !gestureAnchor || !cpState.img) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const rect = getBoxRect();
      const rw = Math.max(rect.width, 1);
      const rh = Math.max(rect.height, 1);

      if (pointers.size === 2 && gestureAnchor.mode === "pinch") {
        const pts = Array.from(pointers.values());
        const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        const curMidX = (pts[0].x + pts[1].x) / 2;
        const curMidY = (pts[0].y + pts[1].y) / 2;

        cpState.zoom = clamp(gestureAnchor.zoom * (curDist / gestureAnchor.dist), 0.5, 3.5);
        cpState.panX = clamp(gestureAnchor.panX + (curMidX - gestureAnchor.midX) / rw, -1.5, 1.5);
        cpState.panY = clamp(gestureAnchor.panY + (curMidY - gestureAnchor.midY) / rh, -1.5, 1.5);
        syncSliderReadouts();
        scheduleRedraw();
      } else if (pointers.size === 1 && gestureAnchor.mode === "pan") {
        cpState.panX = clamp(gestureAnchor.panX + (e.clientX - gestureAnchor.x) / rw, -1.5, 1.5);
        cpState.panY = clamp(gestureAnchor.panY + (e.clientY - gestureAnchor.y) / rh, -1.5, 1.5);
        scheduleRedraw();
      }
    });

    const endPointer = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 1) {
        const rem = Array.from(pointers.values())[0];
        gestureAnchor = {
          mode: "pan",
          x: rem.x,
          y: rem.y,
          panX: cpState.panX,
          panY: cpState.panY,
        };
      } else if (pointers.size === 0) {
        gestureAnchor = null;
        isDragging = false;
        scheduleRedraw();
      }
    };

    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);
    stage.addEventListener("pointerleave", endPointer);

    stage.addEventListener(
      "wheel",
      (e) => {
        if (!cpState.img) return;
        e.preventDefault();
        const delta = clamp(e.deltaY, -24, 24);
        const factor = Math.pow(2, -delta * 0.008);
        cpState.zoom = clamp(cpState.zoom * factor, 0.5, 3.5);
        syncSliderReadouts();
        scheduleRedraw();
      },
      { passive: false }
    );
  }

  // ------------------------------------------------------------
  // 5. UI STATE UPDATES & CONTROLS WIRING
  // ------------------------------------------------------------
  function syncSliderReadouts() {
    const zSlider = document.getElementById("pnpCpZoomSlider");
    const zVal = document.getElementById("pnpCpZoomVal");
    const sSlider = document.getElementById("pnpCpStraightenSlider");
    const sVal = document.getElementById("pnpCpStraightenVal");
    if (zSlider) zSlider.value = String(Math.round(cpState.zoom * 100));
    if (zVal) zVal.textContent = `${Math.round(cpState.zoom * 100)}%`;
    if (sSlider) sSlider.value = String(cpState.straighten);
    if (sVal) sVal.textContent = `${cpState.straighten}°`;
  }

  function updatePriceAndButtonsUI() {
    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    const total = spec.price * cpState.qty;
    const linkOk = hasValidRefLink();
    const normLink = normalizeRefLink(cpState.refLink);

    ["A6", "A4", "A3"].forEach((sz) => {
      const pEl = document.querySelector(`[data-price-for="${sz}"]`);
      if (pEl) pEl.textContent = `₹${PAPER_SIZES[sz].price}`;
    });

    document.querySelectorAll(".pnp-cp-size-btn").forEach((b) => {
      const active = b.dataset.size === cpState.size;
      b.className = `pnp-cp-size-btn brutal-btn border-2 border-black rounded-xl py-2 px-1.5 text-center ${
        active ? "bg-[#FACC15] shadow-brutal-sm" : "bg-white hover:bg-[#FEFCE8]"
      }`;
    });

    document.querySelectorAll(".pnp-cp-ori-btn").forEach((b) => {
      const active = b.dataset.ori === cpState.orientation;
      b.className = `pnp-cp-ori-btn brutal-btn px-2.5 py-2.5 rounded-xl border-2 border-black text-[10px] font-extrabold uppercase ${
        active ? "bg-[#FACC15] shadow-brutal-sm" : "bg-white hover:bg-[#FEFCE8]"
      }`;
    });

    document.querySelectorAll(".pnp-cp-fit-btn").forEach((b) => {
      const active = b.dataset.fit === cpState.fitMode;
      b.className = `pnp-cp-fit-btn brutal-btn px-2.5 py-1 rounded-lg border-2 border-black text-[10px] font-extrabold uppercase ${
        active ? "bg-[#A3E635] shadow-brutal-sm" : "bg-white"
      }`;
    });

    const fitBgRow = document.getElementById("pnpCpFitBgRow");
    if (fitBgRow) fitBgRow.classList.toggle("hidden", cpState.fitMode !== "contain");

    document.querySelectorAll(".pnp-cp-fitbg-btn").forEach((b) => {
      const active = b.dataset.fitbg === cpState.fitBg;
      b.className = `pnp-cp-fitbg-btn px-2 py-0.5 rounded border border-black text-[10px] font-extrabold ${
        active ? "bg-black text-[#FACC15]" : "bg-white text-black"
      }`;
    });

    const bWrap = document.getElementById("pnpCpBorderBtns");
    if (bWrap) {
      bWrap.innerHTML = BORDERS.map(
        (b) =>
          `<button type="button" data-cp-border="${b.id}" class="px-2 py-1 rounded-lg border-2 border-black text-[10px] font-extrabold uppercase ${
            b.id === cpState.borderId ? "bg-black text-[#FACC15]" : "bg-white hover:bg-zinc-100"
          }">${b.label}</button>`
      ).join("");
      bWrap.querySelectorAll("[data-cp-border]").forEach((btn) =>
        btn.addEventListener("click", () => {
          cpState.borderId = btn.dataset.cpBorder;
          updatePriceAndButtonsUI();
          scheduleRedraw();
        })
      );
    }

    const fWrap = document.getElementById("pnpCpFilterBtns");
    if (fWrap) {
      fWrap.innerHTML = FILTERS.map(
        (f) =>
          `<button type="button" data-cp-filter="${f.id}" class="px-2 py-1 rounded-full border-2 border-black text-[10px] font-extrabold uppercase ${
            f.id === cpState.filterId ? "bg-black text-[#FACC15]" : "bg-white hover:bg-zinc-100"
          }">${f.label}</button>`
      ).join("");
      fWrap.querySelectorAll("[data-cp-filter]").forEach((btn) =>
        btn.addEventListener("click", () => {
          cpState.filterId = btn.dataset.cpFilter;
          updatePriceAndButtonsUI();
          scheduleRedraw();
        })
      );
    }

    const specPill = document.getElementById("pnpCpSpecPill");
    if (specPill) {
      specPill.textContent = `${spec.label} • ${spec.cm} • ${cpState.orientation === "landscape" ? "LANDSCAPE" : "PORTRAIT"}`;
    }

    const gridBtn = document.getElementById("pnpCpGridToggle");
    if (gridBtn) {
      gridBtn.textContent = `Grid: ${cpState.showGrid ? "ON" : "OFF"}`;
      gridBtn.className = `px-2 py-0.5 rounded border border-black text-[9px] font-extrabold uppercase ${
        cpState.showGrid ? "bg-[#FACC15]" : "bg-white"
      }`;
    }

    const uploadBtn = document.getElementById("pnpCpUploadBtn");
    if (uploadBtn) {
      uploadBtn.textContent = cpState.img ? "🔄 Change Photo" : "⬆ Upload Photo";
    }

    const clearLinkBtn = document.getElementById("pnpCpClearRefLinkBtn");
    if (clearLinkBtn) {
      clearLinkBtn.classList.toggle("hidden", !cpState.refLink.trim());
    }

    const emptyOv = document.getElementById("pnpCpEmptyOverlay");
    const linkOv = document.getElementById("pnpCpLinkPreviewOverlay");
    const linkUrlEl = document.getElementById("pnpCpLinkOverlayUrl");
    if (cpState.img) {
      emptyOv?.classList.add("hidden");
      linkOv?.classList.add("hidden");
    } else if (linkOk) {
      emptyOv?.classList.add("hidden");
      linkOv?.classList.remove("hidden");
      if (linkUrlEl) linkUrlEl.textContent = normLink;
    } else {
      emptyOv?.classList.remove("hidden");
      linkOv?.classList.add("hidden");
    }

    const qtyEl = document.getElementById("pnpCpQtyVal");
    if (qtyEl) qtyEl.textContent = String(cpState.qty);

    const totEl = document.getElementById("pnpCpTotalText");
    if (totEl) totEl.textContent = `₹${total}`;

    const addBtn = document.getElementById("pnpCpAddBagBtn");
    if (addBtn && !cpState.uploading) {
      if (!cpState.img && linkOk) {
        addBtn.textContent = cpState.editingBagId
          ? "🔗 Update Link Poster in Bag"
          : `🔗 Add Link Poster to Bag (₹${total})`;
      } else {
        addBtn.textContent = cpState.editingBagId
          ? "☁ Update Edited Photo in Bag"
          : `☁ Save to Drive & Add to Bag (₹${total})`;
      }
    }

    updateDpiBadge();
    syncSliderReadouts();
  }

  function handleSelectedFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      alert("Please choose a valid image file (JPG, PNG, or WEBP).");
      return;
    }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      cpState.img = im;
      cpState.fileName = file.name || "custom_poster.jpg";
      cpState.orientation = im.naturalWidth > im.naturalHeight * 1.1 ? "landscape" : "portrait";
      cpState.zoom = 1;
      cpState.panX = 0;
      cpState.panY = 0;
      cpState.rot90 = 0;
      cpState.straighten = 0;
      cpState.flipX = false;
      updatePriceAndButtonsUI();
      redrawPreview();
    };
    im.onerror = () => alert("Could not read this image. Please try another photo.");
    im.src = url;
  }

  function setStatus(msg, isError = false, actionHtml = "") {
    const box = document.getElementById("pnpCpStatusBox");
    const txt = document.getElementById("pnpCpStatusMsg");
    const act = document.getElementById("pnpCpStatusAction");
    if (!box || !txt) return;
    if (!msg) {
      box.classList.add("hidden");
      if (act) act.innerHTML = "";
      return;
    }
    txt.textContent = msg;
    if (act) act.innerHTML = actionHtml || "";
    box.className = `border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold flex flex-wrap items-center justify-between gap-2 ${
      isError ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-black text-[#FACC15]"
    }`;
    box.classList.remove("hidden");
  }

  function buildEditSummary() {
    const linkOk = hasValidRefLink();
    const normLink = normalizeRefLink(cpState.refLink);
    if (!cpState.img && linkOk) {
      const parts = [
        `${cpState.size} ${cpState.orientation === "landscape" ? "Landscape" : "Portrait"}`,
        "Reference Link Print",
      ];
      if (cpState.borderId !== "none") parts.push(`${cpState.borderId} border`);
      parts.push(`Ref: ${normLink}`);
      return parts.join(" • ");
    }

    const parts = [
      `${cpState.size} ${cpState.orientation === "landscape" ? "Landscape" : "Portrait"}`,
      cpState.fitMode === "contain" ? `Fit Full (${cpState.fitBg})` : "Fill & Crop",
      `Zoom ${Math.round(cpState.zoom * 100)}%`,
    ];
    const totalRot = (cpState.rot90 + cpState.straighten) % 360;
    if (totalRot) parts.push(`Rot ${totalRot}°`);
    if (cpState.flipX) parts.push("Flipped");
    if (cpState.borderId !== "none") parts.push(`${cpState.borderId} border`);
    if (cpState.filterId !== "none") parts.push(`Filter: ${cpState.filterId}`);
    if (linkOk) parts.push(`Ref: ${normLink}`);
    return parts.join(" • ");
  }

  // ------------------------------------------------------------
  // 6. UPLOAD EXACT BAKED EDITED JPEG TO GOOGLE DRIVE
  // ------------------------------------------------------------
  async function uploadBakedPosterToDrive(buyerHint) {
    const bakedDataUrl = bakeHighResJpeg();
    const base64Data = bakedDataUrl.split(",")[1];
    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    const safeBuyer = (buyerHint || "Customer").replace(/[^A-Za-z0-9]+/g, "_").slice(0, 24);
    const stamp = Date.now().toString().slice(-6);
    const fileName = `CustomPoster_${cpState.size}_${cpState.orientation}_${safeBuyer}_${stamp}.jpg`;

    const payload = {
      action: "custom_poster_upload",
      type: "custom_poster_upload",
      buyerName: buyerHint || "Website Customer",
      size: cpState.size,
      orientation: cpState.orientation,
      qty: cpState.qty,
      unitPrice: spec.price,
      totalInr: spec.price * cpState.qty,
      editSummary: buildEditSummary(),
      referenceLink: normalizeRefLink(cpState.refLink),
      fileName,
      mimeType: "image/jpeg",
      base64Data,
    };

    const res = await fetch(getApiUrl(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("Apps Script did not return JSON. Add the custom_poster_upload handler and redeploy.");
    }

    const driveUrl = data.folderUrl || data.driveFolderUrl || data.fileUrl || data.url || "";
    if (!data.ok || !driveUrl) {
      throw new Error(data.error || "Drive link missing in Apps Script response.");
    }
    return { driveUrl, fileName };
  }

  function setBusy(busy, label) {
    cpState.uploading = busy;
    const addBtn = document.getElementById("pnpCpAddBagBtn");
    const waBtn = document.getElementById("pnpCpDirectWaBtn");
    if (addBtn) addBtn.disabled = busy;
    if (waBtn) waBtn.disabled = busy;
    if (busy) {
      setStatus(label || "⏳ Baking exact edited poster & uploading to Google Drive...");
    } else {
      updatePriceAndButtonsUI();
    }
  }

  async function saveEditedPosterToBag() {
    const linkOk = hasValidRefLink();
    const normLink = normalizeRefLink(cpState.refLink);

    if (!cpState.img && !linkOk) {
      alert("Please upload a photo OR paste a poster reference link first.");
      return;
    }
    if (!window.PnpBag) {
      alert("Bag engine (pnp-bag.js) not loaded.");
      return;
    }

    const buyerHint =
      document.getElementById("pnpCpCustName")?.value.trim() ||
      document.getElementById("custName")?.value.trim() ||
      "Customer";

    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    const itemId = cpState.editingBagId || `cp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // Save in-memory draft so customer can dynamically Re-Edit from bag
    window.__pnpCustomPosterDrafts[itemId] = {
      img: cpState.img,
      fileName: cpState.fileName,
      refLink: normLink,
      size: cpState.size,
      orientation: cpState.orientation,
      fitMode: cpState.fitMode,
      fitBg: cpState.fitBg,
      borderId: cpState.borderId,
      filterId: cpState.filterId,
      zoom: cpState.zoom,
      panX: cpState.panX,
      panY: cpState.panY,
      rot90: cpState.rot90,
      straighten: cpState.straighten,
      flipX: cpState.flipX,
      qty: cpState.qty,
    };

    // Case 1: Reference link ONLY (no Drive upload needed)
    if (!cpState.img && linkOk) {
      const summary = buildEditSummary();
      const newItem = {
        id: itemId,
        kind: "custom_poster",
        code: "CUSTOM-LINK",
        size: cpState.size,
        title: `Custom Poster (${cpState.size} • Ref Link)`,
        details: summary,
        image: "",
        qty: cpState.qty,
        unitPrice: spec.price,
        lineTotal: spec.price * cpState.qty,
        a6Count: cpState.size === "A6" ? cpState.qty : 0,
        a4Count: cpState.size === "A4" ? cpState.qty : 0,
        a3Count: cpState.size === "A3" ? cpState.qty : 0,
        driveFolderUrl: normLink,
        referenceLink: normLink,
      };

      if (cpState.editingBagId) {
        const items = window.PnpBag.read();
        const idx = items.findIndex((x) => x.id === cpState.editingBagId);
        if (idx >= 0) items[idx] = newItem;
        else items.push(newItem);
        window.PnpBag.write(items);
      } else {
        window.PnpBag.add(newItem);
      }

      setStatus("✓ Reference link poster added to your bag!");
      setTimeout(() => {
        closeCustomPosterStudio();
        document.getElementById("cartDrawerBackdrop")?.classList.remove("hidden");
      }, 300);
      return;
    }

    // Case 2: Uploaded photo (+ optional reference link) -> Bake & upload to Google Drive
    setBusy(true, "⏳ Baking high-res edited poster & uploading to Google Drive...");
    try {
      const { driveUrl } = await uploadBakedPosterToDrive(buyerHint);
      const thumbDataUrl = bakeBagThumbnail();
      const summary = buildEditSummary();

      const newItem = {
        id: itemId,
        kind: "custom_poster",
        code: "CUSTOM",
        size: cpState.size,
        title: `Custom Photo Poster (${cpState.size})`,
        details: summary,
        image: thumbDataUrl,
        qty: cpState.qty,
        unitPrice: spec.price,
        lineTotal: spec.price * cpState.qty,
        a6Count: cpState.size === "A6" ? cpState.qty : 0,
        a4Count: cpState.size === "A4" ? cpState.qty : 0,
        a3Count: cpState.size === "A3" ? cpState.qty : 0,
        driveFolderUrl: driveUrl,
        referenceLink: normLink,
      };

      if (cpState.editingBagId) {
        const items = window.PnpBag.read();
        const idx = items.findIndex((x) => x.id === cpState.editingBagId);
        if (idx >= 0) items[idx] = newItem;
        else items.push(newItem);
        window.PnpBag.write(items);
      } else {
        window.PnpBag.add(newItem);
      }

      setStatus("✓ Exact edited photo saved to Google Drive & added to your bag!");
      setTimeout(() => {
        closeCustomPosterStudio();
        document.getElementById("cartDrawerBackdrop")?.classList.remove("hidden");
      }, 450);
    } catch (err) {
      console.error("Custom poster upload error:", err);
      setStatus(`Upload failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function orderDirectlyOnWhatsApp() {
    const linkOk = hasValidRefLink();
    const normLink = normalizeRefLink(cpState.refLink);

    if (!cpState.img && !linkOk) {
      alert("Please upload a photo OR paste a poster reference link first.");
      return;
    }

    const detailsEl = document.getElementById("pnpCpDirectDetails");
    const nameEl = document.getElementById("pnpCpCustName");
    const hostelEl = document.getElementById("pnpCpCustHostel");
    const phoneEl = document.getElementById("pnpCpCustPhone");
    const notesEl = document.getElementById("pnpCpCustNotes");

    if (nameEl && !nameEl.value && document.getElementById("custName")?.value) {
      nameEl.value = document.getElementById("custName").value;
    }
    if (hostelEl && !hostelEl.value && document.getElementById("custHostel")?.value) {
      hostelEl.value = document.getElementById("custHostel").value;
    }
    if (phoneEl && !phoneEl.value && document.getElementById("custPhone")?.value) {
      phoneEl.value = document.getElementById("custPhone").value;
    }

    const name = nameEl?.value.trim() || "";
    const hostel = hostelEl?.value.trim() || "";
    const phone = phoneEl?.value.trim() || "";
    const notes = notesEl?.value.trim() || "";

    if (!name || !hostel || !phone) {
      if (detailsEl) detailsEl.open = true;
      setStatus("Fill Name, Hostel & Room, and Phone above to order directly on WhatsApp.", true);
      nameEl?.focus();
      return;
    }

    const spec = PAPER_SIZES[cpState.size] || PAPER_SIZES.A4;
    const total = spec.price * cpState.qty;
    const summary = buildEditSummary();
    const freebie = total > 149 ? "3 FREE A6 (In-Stock)" : total > 99 ? "2 FREE A6 (In-Stock)" : "None";

    // Case 1: Reference Link ONLY (immediate WhatsApp open without Drive upload)
    if (!cpState.img && linkOk) {
      fetch(getApiUrl(), {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          type: "custom_poster_order",
          buyerName: name,
          hostelRoom: hostel,
          phone,
          note: `${notes ? notes + " | " : ""}[${summary}]`,
          itemsList: `1. Custom Poster (${cpState.size} • Ref Link) x${cpState.qty} - Rs.${total} [Ref: ${normLink}]\nFREEBIE: ${freebie}`,
          a6Qty: cpState.size === "A6" ? cpState.qty : 0,
          a4Qty: cpState.size === "A4" ? cpState.qty : 0,
          a3Qty: cpState.size === "A3" ? cpState.qty : 0,
          totalInr: total,
          driveFolderUrl: normLink,
        }),
      }).catch(() => {});

      const msg = [
        "*CUSTOM POSTER ORDER - PNP (POSTERS N POLAROIDS)*",
        `Name: ${name}`,
        `Hostel: ${hostel}`,
        `Phone: ${phone}`,
        notes ? `Notes: ${notes}` : "",
        `1. Custom Poster (${cpState.size}) x${cpState.qty} - Rs.${total}`,
        `Specs: ${summary}`,
        `Reference Poster Link: ${normLink}`,
        `*Total: Rs.${total}*`,
        `Freebie: ${freebie}`,
      ]
        .filter(Boolean)
        .join("\n");

      const waUrl = `https://wa.me/${getWhatsAppNumber()}?text=${encodeURIComponent(msg)}`;
      setStatus(
        "✓ Order logged! Opening WhatsApp...",
        false,
        `<a href="${escHtml(waUrl)}" target="_blank" rel="noopener" class="bg-[#22C55E] text-black border border-black px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase shrink-0">💬 Open WhatsApp →</a>`
      );
      openWhatsAppReliable(waUrl);
      return;
    }

    // Case 2: Uploaded Photo (+ optional Reference Link) -> Bake & Upload to Drive first
    setBusy(true, "⏳ Baking exact edited poster & uploading to Google Drive...");
    try {
      const { driveUrl } = await uploadBakedPosterToDrive(name);

      fetch(getApiUrl(), {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          type: "custom_poster_order",
          buyerName: name,
          hostelRoom: hostel,
          phone,
          note: `${notes ? notes + " | " : ""}[${summary}]`,
          itemsList: `1. Custom Photo Poster (${cpState.size}) x${cpState.qty} - Rs.${total} [Edited Photo: ${driveUrl}]${linkOk ? ` [Ref: ${normLink}]` : ""}\nFREEBIE: ${freebie}`,
          a6Qty: cpState.size === "A6" ? cpState.qty : 0,
          a4Qty: cpState.size === "A4" ? cpState.qty : 0,
          a3Qty: cpState.size === "A3" ? cpState.qty : 0,
          totalInr: total,
          driveFolderUrl: driveUrl,
        }),
      }).catch(() => {});

      const msg = [
        "*CUSTOM POSTER ORDER - PNP (POSTERS N POLAROIDS)*",
        `Name: ${name}`,
        `Hostel: ${hostel}`,
        `Phone: ${phone}`,
        notes ? `Notes: ${notes}` : "",
        `1. Custom Photo Poster (${cpState.size}) x${cpState.qty} - Rs.${total}`,
        `Specs: ${summary}`,
        `Edited Print Photo (Drive): ${driveUrl}`,
        linkOk ? `Reference Link: ${normLink}` : "",
        `*Total: Rs.${total}*`,
        `Freebie: ${freebie}`,
      ]
        .filter(Boolean)
        .join("\n");

      const waUrl = `https://wa.me/${getWhatsAppNumber()}?text=${encodeURIComponent(msg)}`;
      setStatus(
        "✓ Uploaded to Drive! Opening WhatsApp...",
        false,
        `<a href="${escHtml(waUrl)}" target="_blank" rel="noopener" class="bg-[#22C55E] text-black border border-black px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase shrink-0">💬 Open WhatsApp →</a>`
      );
      openWhatsAppReliable(waUrl);
    } catch (err) {
      console.error("Direct custom poster order failed:", err);
      setStatus(`Upload failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  // ------------------------------------------------------------
  // 7. ENHANCE BAG DRAWER FOR CUSTOM POSTERS (THUMBNAIL + LINK + +/- + RE-EDIT)
  // ------------------------------------------------------------
  function enhanceBagCustomPosters() {
    if (!window.PnpBag) return;
    const list = document.getElementById("cartItemsList");
    if (!list) return;
    const items = window.PnpBag.read();
    if (!items.some((i) => i.kind === "custom_poster")) return;

    const cards = Array.from(list.children);
    items.forEach((item, idx) => {
      if (item.kind !== "custom_poster" || !cards[idx]) return;
      const canReEdit = !!window.__pnpCustomPosterDrafts[item.id];
      const safeDrive = safeHttpUrl(item.driveFolderUrl);
      const safeRef = safeHttpUrl(item.referenceLink);
      const isLinkOnly = !item.image && !!(safeRef || safeDrive);
      const primaryUrl = safeDrive || safeRef;

      cards[idx].className =
        "bg-[#FFF0F6] border-2 border-black rounded-xl p-2.5 flex items-center gap-2.5 shadow-brutal-sm";
      cards[idx].innerHTML = `
        ${
          item.image
            ? `<img src="${escHtml(item.image)}" alt="Edited preview" class="w-12 h-16 object-cover rounded-md border-2 border-black shrink-0 bg-white" />`
            : `<div class="w-12 h-16 rounded-md border-2 border-black bg-[#A3E635] flex items-center justify-center text-lg shrink-0">${isLinkOnly ? "🔗" : "📸"}</div>`
        }
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1 flex-wrap">
            <span class="bg-[#FF4DA6] text-white px-1.5 py-0.5 rounded text-[8px] font-mono font-extrabold uppercase">CUSTOM ${escHtml(item.size || "")}</span>
            ${
              primaryUrl
                ? `<a href="${escHtml(primaryUrl)}" target="_blank" rel="noopener noreferrer" class="text-[9px] underline font-extrabold text-[#3B1605]">${isLinkOnly ? "Ref Link ↗" : "Drive Link ↗"}</a>`
                : ""
            }
            ${
              !isLinkOnly && safeRef && safeDrive && safeRef !== safeDrive
                ? `<a href="${escHtml(safeRef)}" target="_blank" rel="noopener noreferrer" class="text-[9px] underline font-extrabold text-[#14532D]">Ref ↗</a>`
                : ""
            }
            ${
              canReEdit
                ? `<button type="button" data-cp-reedit="${escHtml(item.id)}" class="text-[9px] underline font-extrabold text-[#EA580C]">✏️ Re-Edit</button>`
                : ""
            }
          </div>
          <p class="text-xs font-extrabold truncate mt-0.5">${escHtml(item.title)}</p>
          <p class="text-[9px] font-semibold text-zinc-600 truncate">${escHtml(item.details || "")}</p>
          <p class="text-xs font-mono font-bold">₹${item.lineTotal ?? item.unitPrice * item.qty}</p>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-cp-bag-delta="-1" data-cp-bag-idx="${idx}" class="w-6 h-6 border-2 border-black rounded bg-white font-extrabold text-xs">-</button>
          <span class="text-xs font-mono font-bold w-4 text-center">${item.qty}</span>
          <button type="button" data-cp-bag-delta="1" data-cp-bag-idx="${idx}" class="w-6 h-6 border-2 border-black rounded bg-white font-extrabold text-xs">+</button>
        </div>
      `;
    });

    list.querySelectorAll("[data-cp-bag-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.cpBagIdx);
        const delta = Number(btn.dataset.cpBagDelta);
        const cur = window.PnpBag.read();
        const it = cur[idx];
        if (!it) return;
        const nextQty = (it.qty || 1) + delta;
        if (nextQty <= 0) {
          cur.splice(idx, 1);
        } else {
          it.qty = nextQty;
          it.lineTotal = nextQty * it.unitPrice;
          it.a6Count = it.size === "A6" ? nextQty : 0;
          it.a4Count = it.size === "A4" ? nextQty : 0;
          it.a3Count = it.size === "A3" ? nextQty : 0;
        }
        window.PnpBag.write(cur);
      });
    });

    list.querySelectorAll("[data-cp-reedit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("cartDrawerBackdrop")?.classList.add("hidden");
        window.openCustomPosterStudio(btn.dataset.cpReedit);
      });
    });
  }

  // ------------------------------------------------------------
  // 8. OPEN / CLOSE & WIRE ALL MODAL EVENTS
  // ------------------------------------------------------------
  window.openCustomPosterStudio = function (editBagId = null) {
    setStatus("");
    if (editBagId && window.__pnpCustomPosterDrafts[editBagId]) {
      const d = window.__pnpCustomPosterDrafts[editBagId];
      Object.assign(cpState, d, { editingBagId: editBagId, uploading: false });
    } else {
      cpState.editingBagId = null;
      cpState.uploading = false;
    }
    const linkInput = document.getElementById("pnpCpRefLinkInput");
    if (linkInput) linkInput.value = cpState.refLink || "";

    document.getElementById("pnpCpBackdrop")?.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");
    updatePriceAndButtonsUI();
    redrawPreview();
  };

  function closeCustomPosterStudio() {
    document.getElementById("pnpCpBackdrop")?.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
  }

  function wireModalEvents() {
    document.getElementById("pnpCpCloseBtn")?.addEventListener("click", closeCustomPosterStudio);
    document.getElementById("pnpCpBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "pnpCpBackdrop") closeCustomPosterStudio();
    });

    const fileInput = document.getElementById("pnpCpFileInput");
    document.getElementById("pnpCpUploadBtn")?.addEventListener("click", () => fileInput?.click());
    document.getElementById("pnpCpEmptyOverlay")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (f) handleSelectedFile(f);
      e.target.value = "";
    });

    // Reference Link input & clear button
    const linkInput = document.getElementById("pnpCpRefLinkInput");
    linkInput?.addEventListener("input", (e) => {
      cpState.refLink = e.target.value;
      updatePriceAndButtonsUI();
    });
    document.getElementById("pnpCpClearRefLinkBtn")?.addEventListener("click", () => {
      cpState.refLink = "";
      if (linkInput) linkInput.value = "";
      updatePriceAndButtonsUI();
    });

    // Desktop drag-and-drop photo onto preview box
    const frameBox = document.getElementById("pnpCpFrameBox");
    frameBox?.addEventListener("dragover", (e) => e.preventDefault());
    frameBox?.addEventListener("drop", (e) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) handleSelectedFile(f);
    });

    document.querySelectorAll(".pnp-cp-size-btn").forEach((b) =>
      b.addEventListener("click", () => {
        cpState.size = b.dataset.size;
        updatePriceAndButtonsUI();
        scheduleRedraw();
      })
    );

    document.querySelectorAll(".pnp-cp-ori-btn").forEach((b) =>
      b.addEventListener("click", () => {
        cpState.orientation = b.dataset.ori;
        cpState.panX = 0;
        cpState.panY = 0;
        updatePriceAndButtonsUI();
        redrawPreview();
      })
    );

    document.querySelectorAll(".pnp-cp-fit-btn").forEach((b) =>
      b.addEventListener("click", () => {
        cpState.fitMode = b.dataset.fit;
        cpState.zoom = 1;
        cpState.panX = 0;
        cpState.panY = 0;
        updatePriceAndButtonsUI();
        scheduleRedraw();
      })
    );

    document.querySelectorAll(".pnp-cp-fitbg-btn").forEach((b) =>
      b.addEventListener("click", () => {
        cpState.fitBg = b.dataset.fitbg;
        updatePriceAndButtonsUI();
        scheduleRedraw();
      })
    );

    document.getElementById("pnpCpZoomSlider")?.addEventListener("input", (e) => {
      cpState.zoom = clamp(Number(e.target.value) / 100, 0.5, 3.5);
      syncSliderReadouts();
      scheduleRedraw();
    });
    document.getElementById("pnpCpZoomOutBtn")?.addEventListener("click", () => {
      cpState.zoom = clamp(cpState.zoom - 0.12, 0.5, 3.5);
      syncSliderReadouts();
      scheduleRedraw();
    });
    document.getElementById("pnpCpZoomInBtn")?.addEventListener("click", () => {
      cpState.zoom = clamp(cpState.zoom + 0.12, 0.5, 3.5);
      syncSliderReadouts();
      scheduleRedraw();
    });

    document.getElementById("pnpCpRotLeftBtn")?.addEventListener("click", () => {
      cpState.rot90 = (cpState.rot90 + 270) % 360;
      scheduleRedraw();
    });
    document.getElementById("pnpCpRotRightBtn")?.addEventListener("click", () => {
      cpState.rot90 = (cpState.rot90 + 90) % 360;
      scheduleRedraw();
    });
    document.getElementById("pnpCpFlipBtn")?.addEventListener("click", () => {
      cpState.flipX = !cpState.flipX;
      scheduleRedraw();
    });
    document.getElementById("pnpCpStraightenSlider")?.addEventListener("input", (e) => {
      cpState.straighten = clamp(Number(e.target.value), -45, 45);
      syncSliderReadouts();
      scheduleRedraw();
    });

    document.getElementById("pnpCpGridToggle")?.addEventListener("click", () => {
      cpState.showGrid = !cpState.showGrid;
      updatePriceAndButtonsUI();
      scheduleRedraw();
    });
    document.getElementById("pnpCpResetViewBtn")?.addEventListener("click", () => {
      cpState.zoom = 1;
      cpState.panX = 0;
      cpState.panY = 0;
      cpState.rot90 = 0;
      cpState.straighten = 0;
      cpState.flipX = false;
      updatePriceAndButtonsUI();
      scheduleRedraw();
    });

    document.getElementById("pnpCpQtyMinus")?.addEventListener("click", () => {
      cpState.qty = Math.max(1, cpState.qty - 1);
      updatePriceAndButtonsUI();
    });
    document.getElementById("pnpCpQtyPlus")?.addEventListener("click", () => {
      cpState.qty = Math.min(30, cpState.qty + 1);
      updatePriceAndButtonsUI();
    });

    document.getElementById("pnpCpPreviewDlBtn")?.addEventListener("click", () => {
      if (!cpState.img) {
        alert("Upload a photo first to save a preview.");
        return;
      }
      const a = document.createElement("a");
      a.download = `pnp-custom-${cpState.size.toLowerCase()}-${Date.now().toString().slice(-4)}.jpg`;
      a.href = bakeHighResJpeg();
      a.click();
    });

    document.getElementById("pnpCpAddBagBtn")?.addEventListener("click", saveEditedPosterToBag);
    document.getElementById("pnpCpDirectWaBtn")?.addEventListener("click", orderDirectlyOnWhatsApp);

    bindStageGestures();
  }

  function boot() {
    injectStyles();
    injectEntryButtons();
    injectModalHTML();
    wireModalEvents();
    syncCustomPosterPrices();

    // Re-enhance bag after app.js renders #cartItemsList
    window.addEventListener("pnp:bag-updated", () => setTimeout(enhanceBagCustomPosters, 0));
    setTimeout(enhanceBagCustomPosters, 300);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
