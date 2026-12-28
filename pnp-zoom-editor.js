// ============================================================================
// pnp-zoom-editor.js — Shared Pan, Fit-Full (No Cut), Zoom, Filter & Caption
// Studio for both polaroids.html (data-product="Polaroid") and
// photostrips.html (data-product="Photostrip").
// ============================================================================
(function initPnpZoomEditor() {
  const isStrip = String(document.body?.dataset?.product || "").toLowerCase().includes("strip");
  const ACCENT = isStrip ? "#A3E635" : "#FF4DA6";
  const ACCENT_TEXT = isStrip ? "#000000" : "#FFFFFF";
  const HEADER_BG = isStrip ? "#A3E635" : "#FACC15";
  const BADGE_TEXT = isStrip ? "#A3E635" : "#FACC15";
  const ASPECT_CLASS = isStrip ? "aspect-[4/3.6]" : "aspect-[4/4.3]";
  const CAPTION_CLASS = isStrip ? "pnp-strip-caption" : "pnp-pol-caption";
  const NOTE_PREFIX = isStrip ? "Photostrip" : "Polaroid";
  const ITEM_WORD = isStrip ? "Photo" : "Polaroid";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const FILTERS = [
    { id: "none", label: "Original", css: "none" },
    { id: "vintage", label: "Vintage Warm", css: "sepia(0.35) contrast(1.08) saturate(1.22) brightness(1.02)" },
    { id: "bw", label: "B&W Film", css: "grayscale(1) contrast(1.26) brightness(1.03)" },
    { id: "fade", label: "Retro Fade", css: "contrast(0.86) brightness(1.1) sepia(0.22) saturate(0.82)" },
    { id: "vivid", label: "Crisp Pop", css: "contrast(1.12) saturate(1.32) brightness(1.03)" },
  ];

  const FONTS = [
    { id: "handwritten", label: "Handwritten", cls: "font-handwritten" },
    { id: "mono", label: "Typewriter", cls: "font-mono" },
    { id: "clean", label: "Clean Bold", cls: "font-clean" },
  ];

  // 1. Inject shared CSS once
  if (!document.getElementById("pnpZoomEditorStyles")) {
    const styleEl = document.createElement("style");
    styleEl.id = "pnpZoomEditorStyles";
    styleEl.textContent = `
      .font-handwritten { font-family: "Caveat", cursive, sans-serif; }
      .${CAPTION_CLASS} {
        width: 100%;
        text-align: center;
        color: #18181b;
        padding: 3px 4px 1px;
        line-height: 1.15;
        word-break: break-word;
        pointer-events: none;
      }
      .${CAPTION_CLASS}.font-handwritten { font-size: ${isStrip ? "0.95rem" : "1rem"}; font-weight: 700; }
      .${CAPTION_CLASS}.font-mono { font-size: 0.64rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
      .${CAPTION_CLASS}.font-clean { font-family: "Plus Jakarta Sans", sans-serif; font-size: 0.68rem; font-weight: 800; }
      .pnp-zoom-caption.font-handwritten { font-size: 1.5rem; font-weight: 700; }
      .pnp-zoom-caption.font-mono { font-size: 0.9rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; }
      .pnp-zoom-caption.font-clean { font-family: "Plus Jakarta Sans", sans-serif; font-size: 1rem; font-weight: 800; }
      .pnp-slot-edit-btn {
        position: absolute;
        top: 6px;
        left: 6px;
        z-index: 20;
        background: #FACC15;
        color: #000000;
        border: 2px solid #000000;
        border-radius: 999px;
        padding: 2px 8px;
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        box-shadow: 2px 2px 0px #000000;
        cursor: pointer;
        line-height: 1.25;
        transition: transform 0.12s ease, background-color 0.12s ease;
      }
      .pnp-slot-edit-btn:hover {
        background: ${ACCENT};
        color: ${ACCENT_TEXT};
        transform: scale(1.05);
      }
      #zeImgViewport {
        touch-action: none;
        overscroll-behavior: contain;
      }
      .pnp-zoom-stage-can-pan { cursor: grab; }
      .pnp-zoom-stage-can-pan:active { cursor: grabbing; }
    `;
    document.head.appendChild(styleEl);
  }

  // 2. Inject Modal HTML cleanly (replaces any old modal with same ID)
  document.getElementById("pnpZoomEditorModal")?.remove();
  const modalWrapper = document.createElement("div");
  modalWrapper.innerHTML = `
  <div id="pnpZoomEditorModal" class="fixed inset-0 z-[70] hidden bg-black/80 backdrop-blur-sm p-2 sm:p-4 flex items-center justify-center">
    <div class="bg-[#fffdf5] border-[3px] border-black rounded-2xl shadow-[6px_6px_0px_#000] w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">

      <!-- Header -->
      <div style="background:${HEADER_BG};" class="border-b-[3px] border-black px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2">
          <span id="zeSlotBadge" style="color:${BADGE_TEXT};" class="bg-black px-2.5 py-0.5 rounded-md text-xs font-mono font-extrabold">${ITEM_WORD.toUpperCase()} #1</span>
          <span id="zeCountText" class="text-xs font-mono font-bold text-black/80">1 of 1 uploaded</span>
        </div>
        <div class="flex items-center gap-2">
          <button id="zePrevBtn" type="button" class="brutal-btn bg-white border-2 border-black rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase">← Prev</button>
          <button id="zeNextBtn" type="button" class="brutal-btn bg-white border-2 border-black rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase">Next →</button>
          <button id="zeCloseBtn" type="button" class="brutal-btn bg-black text-white border-2 border-black rounded-lg px-3 py-1 text-xs font-extrabold uppercase">Done ✕</button>
        </div>
      </div>

      <!-- Body -->
      <div class="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">

        <!-- Left: Zoomable & Pannable Preview Stage -->
        <div class="md:w-[54%] bg-[#1c1917] p-3.5 sm:p-5 flex flex-col items-center justify-between gap-3 border-b-[3px] md:border-b-0 md:border-r-[3px] border-black shrink-0">

          <!-- Top Bar: Zoom + Fit/Fill + Compare -->
          <div class="w-full flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 bg-black/75 border border-zinc-700 rounded-full px-2 py-1">
              <button type="button" data-zoom="1" class="ze-zoom-preset px-2 py-0.5 rounded-full text-[10px] font-mono font-bold">1×</button>
              <button type="button" data-zoom="1.5" class="ze-zoom-preset px-2 py-0.5 rounded-full text-[10px] font-mono font-bold">1.5×</button>
              <button type="button" data-zoom="2.2" class="ze-zoom-preset px-2 py-0.5 rounded-full text-[10px] font-mono font-bold">2.2×</button>
              <input id="zeZoomSlider" type="range" min="100" max="250" step="5" value="100"
                aria-label="Zoom level"
                class="w-16 sm:w-20 accent-[#FACC15] cursor-pointer ml-1" />
              <span id="zeZoomPct" class="text-[10px] font-mono font-bold text-zinc-200 w-9 text-right">100%</span>
            </div>

            <button id="zeCompareBtn" type="button"
              class="brutal-btn bg-white text-black border-2 border-black rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase select-none">
              👁 Compare Original
            </button>
          </div>

          <!-- Framing Mode + Pan Buttons Bar -->
          <div class="w-full flex flex-wrap items-center justify-between gap-2 bg-black/60 border border-zinc-700 rounded-xl px-2.5 py-1.5">
            <!-- Fit vs Fill Toggle -->
            <div class="flex items-center gap-1">
              <button id="zeModeCoverBtn" type="button"
                class="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border border-black transition-colors">
                ✂ Fill &amp; Pan
              </button>
              <button id="zeModeContainBtn" type="button"
                class="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border border-black transition-colors">
                🖼 Fit Full (No Cut)
              </button>
            </div>

            <!-- Visible Pan / Reposition Controls -->
            <div class="flex items-center gap-1">
              <span class="text-[9px] font-mono font-bold uppercase text-zinc-400 mr-0.5">PAN:</span>
              <button type="button" data-pan="up" title="Pan Up (Show Top)"
                class="ze-pan-btn w-6 h-6 rounded bg-zinc-800 hover:bg-[#FACC15] hover:text-black text-white text-xs font-extrabold flex items-center justify-center border border-zinc-600">⬆</button>
              <button type="button" data-pan="down" title="Pan Down (Show Bottom)"
                class="ze-pan-btn w-6 h-6 rounded bg-zinc-800 hover:bg-[#FACC15] hover:text-black text-white text-xs font-extrabold flex items-center justify-center border border-zinc-600">⬇</button>
              <button type="button" data-pan="left" title="Pan Left"
                class="ze-pan-btn w-6 h-6 rounded bg-zinc-800 hover:bg-[#FACC15] hover:text-black text-white text-xs font-extrabold flex items-center justify-center border border-zinc-600">⬅</button>
              <button type="button" data-pan="right" title="Pan Right"
                class="ze-pan-btn w-6 h-6 rounded bg-zinc-800 hover:bg-[#FACC15] hover:text-black text-white text-xs font-extrabold flex items-center justify-center border border-zinc-600">➡</button>
              <button type="button" data-pan="center" title="Reset Position & Zoom"
                class="ze-pan-btn px-1.5 h-6 rounded bg-zinc-800 hover:bg-[#A3E635] hover:text-black text-zinc-200 text-[9px] font-mono font-bold border border-zinc-600">CENTER</button>
            </div>
          </div>

          <!-- Card Preview -->
          <div class="w-full flex items-center justify-center py-0.5">
            <div class="relative bg-white border-[3px] border-black p-3 pb-4 shadow-[0_18px_40px_rgba(0,0,0,0.55)] w-full max-w-[320px] sm:max-w-[350px]">
              <span id="zeActiveFilterTag"
                style="color:${BADGE_TEXT};"
                class="absolute top-5 right-5 z-10 bg-black/80 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase pointer-events-none">
                Original
              </span>

              <div id="zeImgViewport"
                class="relative w-full ${ASPECT_CLASS} overflow-hidden bg-white border border-black/20 select-none">
                <img id="zePreviewImg" src="" alt="Zoomed Preview" draggable="false"
                  class="w-full h-full object-cover origin-center will-change-transform" />
              </div>

              <div id="zePreviewCaption"
                class="${CAPTION_CLASS} pnp-zoom-caption font-handwritten min-h-[38px] flex items-center justify-center text-zinc-400 mt-1">
                No bottom text
              </div>
            </div>
          </div>

          <p id="zePanHint" class="text-[10px] font-mono text-zinc-300 text-center">
            Drag photo or use PAN arrows to frame • Tap "Fit Full (No Cut)" to show the whole poster.
          </p>
        </div>

        <!-- Right: Controls -->
        <div class="flex-1 p-4 sm:p-5 space-y-5 overflow-y-auto bg-[#fffdf5]">

          <!-- Filter Picker -->
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-xs font-extrabold uppercase tracking-wide">Filter for This ${ITEM_WORD}</h4>
              <button id="zeApplyFilterAllBtn" type="button"
                class="text-[10px] font-mono font-bold underline text-[#3B1605] hover:text-[#EA580C]">
                Apply filter to all
              </button>
            </div>
            <div id="zeFilterGrid" class="grid grid-cols-2 sm:grid-cols-3 gap-2"></div>
          </div>

          <!-- Framing Quick Action -->
          <div class="flex items-center justify-between gap-2 bg-[#FEFCE8] border-2 border-black rounded-xl px-3 py-2">
            <span id="zeFrameStatusText" class="text-[11px] font-mono font-bold text-black">Mode: Fill &amp; Pan (50%, 50%)</span>
            <button id="zeApplyFitAllBtn" type="button"
              class="text-[10px] font-mono font-bold underline text-[#3B1605] hover:text-[#EA580C] shrink-0">
              Apply fit mode to all
            </button>
          </div>

          <!-- Caption Picker -->
          <div class="space-y-2 pt-3 border-t-2 border-black/15">
            <div class="flex items-center justify-between gap-2">
              <label for="zeCaptionInput" class="text-xs font-extrabold uppercase tracking-wide">Bottom Text (This ${ITEM_WORD})</label>
              <button id="zeApplyTextAllBtn" type="button"
                class="text-[10px] font-mono font-bold underline text-[#3B1605] hover:text-[#EA580C]">
                Apply text to all
              </button>
            </div>
            <div class="flex items-center gap-2">
              <input id="zeCaptionInput" type="text" maxlength="${isStrip ? 32 : 38}"
                placeholder="Write a caption or date..."
                class="flex-1 min-w-0 bg-white border-2 border-black rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none focus:bg-[#FEFCE8]" />
              <button id="zeClearCaptionBtn" type="button"
                class="brutal-btn bg-white hover:bg-zinc-100 border-2 border-black rounded-xl px-3 py-2 text-xs font-extrabold uppercase shrink-0">
                Clear
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-1">
              <span class="text-[10px] font-mono font-bold uppercase text-zinc-600">Font:</span>
              <div id="zeFontRow" class="flex flex-wrap gap-1.5"></div>
            </div>
          </div>

          <!-- Switcher Strip -->
          <div class="space-y-2 pt-3 border-t-2 border-black/15">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold uppercase text-zinc-700">Switch ${ITEM_WORD}</span>
              <button id="zeResetSlotBtn" type="button"
                class="text-[10px] font-mono font-bold text-red-600 hover:underline">
                Reset this ${ITEM_WORD.toLowerCase()}
              </button>
            </div>
            <div id="zeThumbStrip" class="flex items-center gap-2 overflow-x-auto pb-1"></div>
          </div>

          <p id="zeFeedbackMsg" class="hidden text-xs font-mono font-bold bg-[#F4FCE3] border-2 border-black rounded-xl px-3 py-2 text-black"></p>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(modalWrapper.firstElementChild);

  // State
  const slotStyles = {};
  let uploadedSlots = [];
  let activeSlotNum = null;
  let zoomLevel = 1;
  let panX = 0;
  let panY = 0;
  let isComparingOriginal = false;
  let observer = null;
  let rafId = null;
  let feedbackTimer = null;

  // DOM refs
  const previewContainer = document.getElementById("visualPreviewContainer");
  const uploadedStrip = document.getElementById("pnpUploadedStrip");
  const editorStripHint = document.getElementById("pnpEditorStripHint");
  const openZoomEditorBtn = document.getElementById("pnpOpenZoomEditorBtn");

  const modal = document.getElementById("pnpZoomEditorModal");
  const zeSlotBadge = document.getElementById("zeSlotBadge");
  const zeCountText = document.getElementById("zeCountText");
  const zePrevBtn = document.getElementById("zePrevBtn");
  const zeNextBtn = document.getElementById("zeNextBtn");
  const zeCloseBtn = document.getElementById("zeCloseBtn");

  const zeImgViewport = document.getElementById("zeImgViewport");
  const zePreviewImg = document.getElementById("zePreviewImg");
  const zePreviewCaption = document.getElementById("zePreviewCaption");
  const zeActiveFilterTag = document.getElementById("zeActiveFilterTag");
  const zeZoomSlider = document.getElementById("zeZoomSlider");
  const zeZoomPct = document.getElementById("zeZoomPct");
  const zeCompareBtn = document.getElementById("zeCompareBtn");
  const zeModeCoverBtn = document.getElementById("zeModeCoverBtn");
  const zeModeContainBtn = document.getElementById("zeModeContainBtn");
  const zeFrameStatusText = document.getElementById("zeFrameStatusText");
  const zeApplyFitAllBtn = document.getElementById("zeApplyFitAllBtn");

  const zeFilterGrid = document.getElementById("zeFilterGrid");
  const zeCaptionInput = document.getElementById("zeCaptionInput");
  const zeClearCaptionBtn = document.getElementById("zeClearCaptionBtn");
  const zeFontRow = document.getElementById("zeFontRow");
  const zeThumbStrip = document.getElementById("zeThumbStrip");
  const zeApplyFilterAllBtn = document.getElementById("zeApplyFilterAllBtn");
  const zeApplyTextAllBtn = document.getElementById("zeApplyTextAllBtn");
  const zeResetSlotBtn = document.getElementById("zeResetSlotBtn");
  const zeFeedbackMsg = document.getElementById("zeFeedbackMsg");

  function defaultStyle() {
    return {
      filterId: "none",
      caption: "",
      fontId: "handwritten",
      fitMode: "cover", // "cover" (Fill & Pan) or "contain" (Fit Full - No Cut)
      posX: 50,
      posY: 50,
      zoom: 1,
      panPctX: 0,
      panPctY: 0,
    };
  }

  function getStyle(slotNum) {
    if (!slotStyles[slotNum]) slotStyles[slotNum] = defaultStyle();
    return slotStyles[slotNum];
  }

  function isStyleCustomized(st) {
    return (
      st.filterId !== "none" ||
      Boolean(st.caption) ||
      st.fitMode !== "cover" ||
      (st.zoom || 1) > 1.01 ||
      Math.abs((st.posX ?? 50) - 50) > 1 ||
      Math.abs((st.posY ?? 50) - 50) > 1
    );
  }

  function getFilterObj(id) {
    return FILTERS.find((f) => f.id === id) || FILTERS[0];
  }

  function getFontObj(id) {
    return FONTS.find((f) => f.id === id) || FONTS[0];
  }

  function formatSlotBadge(slotNum) {
    if (isStrip) {
      const stripNo = Math.ceil(slotNum / 3);
      const frameNo = ((slotNum - 1) % 3) + 1;
      return `STRIP ${stripNo} • PHOTO ${frameNo} (#${slotNum})`;
    }
    return `POLAROID #${slotNum}`;
  }

  function showFeedback(msg) {
    if (!zeFeedbackMsg) return;
    zeFeedbackMsg.textContent = msg;
    zeFeedbackMsg.classList.remove("hidden");
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => zeFeedbackMsg.classList.add("hidden"), 2200);
  }

  function findSlotContainer(img) {
    let cur = img.parentElement;
    let best = img.parentElement;
    while (cur && cur !== previewContainer) {
      if (cur.querySelectorAll("img").length > 1) break;
      best = cur;
      if (
        cur.dataset?.slot !== undefined ||
        cur.dataset?.index !== undefined ||
        (!isStrip && /\bbg-white\b/.test(cur.className || ""))
      ) {
        break;
      }
      cur = cur.parentElement;
    }
    return best || img.parentElement;
  }

  function extractSlotNumber(el, fallbackNum) {
    if (!el) return fallbackNum;
    if (el.dataset?.slot) return Number(el.dataset.slot) || fallbackNum;
    if (el.dataset?.index) return Number(el.dataset.index) + 1;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const m = (node.nodeValue || "").trim().match(/^#(\d+)$/);
      if (m) return parseInt(m[1], 10);
    }
    return fallbackNum;
  }

  function scheduleSync() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      syncPreview();
    });
  }

  function applyStyleToImgElement(img, st, filterCss) {
    img.style.filter = filterCss;
    img.style.objectFit = st.fitMode === "contain" ? "contain" : "cover";
    img.style.backgroundColor = st.fitMode === "contain" ? "#ffffff" : "";
    img.style.objectPosition = `${st.posX ?? 50}% ${st.posY ?? 50}%`;
    img.style.transform = `translate(${st.panPctX ?? 0}%, ${st.panPctY ?? 0}%) scale(${st.zoom ?? 1})`;
    if (img.parentElement) img.parentElement.style.overflow = "hidden";
  }

  function syncPreview() {
    if (observer) observer.disconnect();
    try {
      const found = [];
      if (previewContainer) {
        const imgs = previewContainer.querySelectorAll("img");
        let fallbackIdx = 1;

        imgs.forEach((img) => {
          const src = img.getAttribute("src") || "";
          if (!src.startsWith("data:image") && !src.startsWith("blob:")) return;

          const card = findSlotContainer(img);
          const slotNum = extractSlotNumber(card, fallbackIdx++);
          const st = getStyle(slotNum);
          const fObj = getFilterObj(st.filterId);
          const fontObj = getFontObj(st.fontId);

          found.push({ slotNum, src, img, card });
          applyStyleToImgElement(img, st, fObj.css);

          if (card) {
            if (getComputedStyle(card).position === "static") card.style.position = "relative";

            let editBtn = card.querySelector(":scope > .pnp-slot-edit-btn");
            if (!editBtn) {
              editBtn = document.createElement("button");
              editBtn.type = "button";
              editBtn.className = "pnp-slot-edit-btn";
              editBtn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                openZoomEditor(Number(editBtn.dataset.slotNum));
              });
              card.appendChild(editBtn);
            }
            editBtn.dataset.slotNum = String(slotNum);
            const label = isStyleCustomized(st) ? "✎ Edited" : "✎ Edit / Pan";
            if (editBtn.textContent !== label) editBtn.textContent = label;

            // Caption rendering
            let anchor = isStrip ? card : img;
            if (!isStrip) {
              const p = img.parentElement;
              if (p && p !== card && /\b(aspect-|overflow-hidden)\b/.test(p.className || "")) anchor = p;
            }
            if (anchor && anchor.parentElement) {
              let capEl = anchor.nextElementSibling;
              if (!capEl || !capEl.classList.contains(CAPTION_CLASS)) {
                capEl = document.createElement("div");
                anchor.insertAdjacentElement("afterend", capEl);
              }
              const nextClass = `${CAPTION_CLASS} ${fontObj.cls}`;
              const nextDisp = st.caption ? "block" : "none";
              if (capEl.className !== nextClass) capEl.className = nextClass;
              if (capEl.textContent !== st.caption) capEl.textContent = st.caption;
              if (capEl.style.display !== nextDisp) capEl.style.display = nextDisp;
            }
          }
        });
      }

      found.sort((a, b) => a.slotNum - b.slotNum);
      uploadedSlots = found;
      renderQuickEditorStrip();

      if (modal && !modal.classList.contains("hidden")) {
        if (!uploadedSlots.length) closeZoomEditor();
        else if (!uploadedSlots.some((s) => s.slotNum === activeSlotNum)) {
          activeSlotNum = uploadedSlots[0].slotNum;
          renderZoomEditor();
        } else {
          renderZoomEditorThumbStrip();
        }
      }

      if (isStrip) window.PNP_STRIP_STYLES = { ...slotStyles };
      else window.PNP_POLAROID_STYLES = { ...slotStyles };
    } finally {
      if (observer && previewContainer) {
        observer.observe(previewContainer, { childList: true, subtree: true });
      }
    }
  }

  function renderQuickEditorStrip() {
    if (!uploadedStrip || !editorStripHint || !openZoomEditorBtn) return;
    if (!uploadedSlots.length) {
      openZoomEditorBtn.disabled = true;
      uploadedStrip.classList.add("hidden");
      uploadedStrip.innerHTML = "";
      editorStripHint.textContent = `Upload at least 1 photo below to pan, fit full poster, add filters, or write text.`;
      return;
    }

    openZoomEditorBtn.disabled = false;
    const editedCount = uploadedSlots.filter((s) => isStyleCustomized(getStyle(s.slotNum))).length;
    editorStripHint.textContent = `${uploadedSlots.length} photo${uploadedSlots.length > 1 ? "s" : ""} ready • ${editedCount} customized. Tap any photo below to Pan, Fit Full, or add filters.`;
    uploadedStrip.classList.remove("hidden");

    uploadedStrip.innerHTML = uploadedSlots.map((s) => {
      const st = getStyle(s.slotNum);
      const fObj = getFilterObj(st.filterId);
      const tag = isStrip ? `S${Math.ceil(s.slotNum / 3)} • #${s.slotNum}` : `#${s.slotNum}`;
      const sub = st.caption || (st.fitMode === "contain" ? "Fit Full" : fObj.label);
      return `
        <button type="button" data-open-slot="${s.slotNum}"
          class="brutal-btn flex items-center gap-2 px-2 py-1.5 rounded-xl border-2 border-black shrink-0 ${isStyleCustomized(st) ? "bg-[#FEFCE8]" : "bg-[#fffdf5] hover:bg-zinc-100"}">
          <img src="${escapeHtml(s.src)}" alt="${escapeHtml(tag)}"
            class="w-9 h-9 rounded-md border border-black bg-white"
            style="object-fit:${st.fitMode};object-position:${st.posX}% ${st.posY}%;filter:${fObj.css};" />
          <div class="text-left leading-tight pr-1">
            <div class="text-[11px] font-mono font-extrabold">${escapeHtml(tag)}</div>
            <div class="text-[10px] font-bold text-zinc-600 max-w-[92px] truncate">${escapeHtml(sub)}</div>
          </div>
        </button>`;
    }).join("");

    uploadedStrip.querySelectorAll("button[data-open-slot]").forEach((btn) => {
      btn.addEventListener("click", () => openZoomEditor(Number(btn.dataset.openSlot)));
    });
  }

  // ================= ZOOM, FIT & PAN ENGINE =================
  function clampPan(x, y, z = zoomLevel) {
    if (!zeImgViewport || z <= 1.01) return { x: 0, y: 0 };
    const maxX = ((zeImgViewport.clientWidth * (z - 1)) / 2) + 12;
    const maxY = ((zeImgViewport.clientHeight * (z - 1)) / 2) + 12;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function setGestureTransition(enabled) {
    if (zePreviewImg) zePreviewImg.style.transition = enabled ? "transform 140ms ease" : "none";
  }

  function setZoom(level) {
    zoomLevel = Math.max(1, Math.min(2.5, level));
    if (zoomLevel <= 1.01) {
      panX = 0;
      panY = 0;
    } else {
      const c = clampPan(panX, panY, zoomLevel);
      panX = c.x;
      panY = c.y;
    }
    applyZoomTransform();
    scheduleSync();
  }

  function applyZoomTransform() {
    if (!zePreviewImg || activeSlotNum === null) return;
    const st = getStyle(activeSlotNum);
    const vpW = zeImgViewport?.clientWidth || 1;
    const vpH = zeImgViewport?.clientHeight || 1;
    const pctX = (panX / vpW) * 100;
    const pctY = (panY / vpH) * 100;

    st.zoom = zoomLevel;
    st.panPctX = pctX;
    st.panPctY = pctY;

    const filterCss = isComparingOriginal ? "none" : getFilterObj(st.filterId).css;
    applyStyleToImgElement(zePreviewImg, st, filterCss);

    const pct = Math.round(zoomLevel * 100);
    if (zeZoomSlider) zeZoomSlider.value = String(pct);
    if (zeZoomPct) zeZoomPct.textContent = `${pct}%`;

    if (zeImgViewport) {
      zeImgViewport.classList.toggle("pnp-zoom-stage-can-pan", zoomLevel > 1.01 || st.fitMode === "cover");
    }

    document.querySelectorAll(".ze-zoom-preset").forEach((btn) => {
      const z = parseFloat(btn.dataset.zoom);
      const active = Math.abs(z - zoomLevel) < 0.08;
      btn.className = `ze-zoom-preset px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${active ? "bg-[#FACC15] text-black" : "text-white hover:bg-zinc-700"}`;
    });

    // Update Fit / Fill active styling + status text
    if (zeModeCoverBtn && zeModeContainBtn) {
      const isCover = st.fitMode === "cover";
      zeModeCoverBtn.className = `px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border border-black ${isCover ? "bg-[#FACC15] text-black" : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"}`;
      zeModeContainBtn.className = `px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border border-black ${!isCover ? "bg-[#A3E635] text-black" : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"}`;
    }

    if (zeFrameStatusText) {
      if (st.fitMode === "contain") {
        zeFrameStatusText.textContent = zoomLevel > 1.01 ? `Mode: Fit Full • Zoom ${pct}%` : "Mode: Fit Full (No Cut)";
      } else {
        zeFrameStatusText.textContent = `Mode: Fill • Pan (${Math.round(st.posX)}%, ${Math.round(st.posY)}%)${zoomLevel > 1.01 ? ` • ${pct}%` : ""}`;
      }
    }
  }

  function nudgePan(dir) {
    if (activeSlotNum === null) return;
    const st = getStyle(activeSlotNum);
    setGestureTransition(true);

    if (dir === "center") {
      st.posX = 50;
      st.posY = 50;
      zoomLevel = 1;
      panX = 0;
      panY = 0;
      applyZoomTransform();
      scheduleSync();
      return;
    }

    if (zoomLevel <= 1.01 && st.fitMode === "cover") {
      const step = 12;
      if (dir === "up") st.posY = Math.max(0, st.posY - step);
      if (dir === "down") st.posY = Math.min(100, st.posY + step);
      if (dir === "left") st.posX = Math.max(0, st.posX - step);
      if (dir === "right") st.posX = Math.min(100, st.posX + step);
      applyZoomTransform();
      scheduleSync();
    } else if (zoomLevel > 1.01) {
      const stepPx = 28;
      let nx = panX;
      let ny = panY;
      if (dir === "up") ny += stepPx;
      if (dir === "down") ny -= stepPx;
      if (dir === "left") nx += stepPx;
      if (dir === "right") nx -= stepPx;
      const c = clampPan(nx, ny, zoomLevel);
      panX = c.x;
      panY = c.y;
      applyZoomTransform();
      scheduleSync();
    } else {
      showFeedback("Already showing full poster. Zoom in (1.5×) or switch to Fill & Pan to slide.");
    }
  }

  function openZoomEditor(slotNum) {
    if (!uploadedSlots.length || !modal) return;
    const target = uploadedSlots.find((s) => s.slotNum === slotNum) || uploadedSlots[0];
    activeSlotNum = target.slotNum;
    isComparingOriginal = false;
    const st = getStyle(activeSlotNum);
    zoomLevel = st.zoom || 1;
    renderZoomEditor();
    modal.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");
    requestAnimationFrame(() => {
      const vpW = zeImgViewport?.clientWidth || 1;
      const vpH = zeImgViewport?.clientHeight || 1;
      panX = ((st.panPctX || 0) / 100) * vpW;
      panY = ((st.panPctY || 0) / 100) * vpH;
      applyZoomTransform();
    });
  }

  function closeZoomEditor() {
    if (!modal) return;
    modal.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
  }

  function updateZoomPreviewVisuals() {
    const slot = uploadedSlots.find((s) => s.slotNum === activeSlotNum);
    if (!slot) return;
    const st = getStyle(slot.slotNum);
    const fObj = getFilterObj(st.filterId);
    const fontObj = getFontObj(st.fontId);

    if (zePreviewImg && zePreviewImg.getAttribute("src") !== slot.src) {
      zePreviewImg.setAttribute("src", slot.src);
    }
    if (zeActiveFilterTag) {
      zeActiveFilterTag.textContent = isComparingOriginal ? "ORIGINAL (COMPARING)" : fObj.label.toUpperCase();
    }
    if (zePreviewCaption) {
      zePreviewCaption.className = `${CAPTION_CLASS} pnp-zoom-caption ${fontObj.cls} min-h-[38px] flex items-center justify-center mt-1 ${st.caption ? "text-black" : "text-zinc-400"}`;
      zePreviewCaption.textContent = st.caption || "No bottom text";
    }
    if (zeCompareBtn) {
      zeCompareBtn.className = `brutal-btn border-2 border-black rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase select-none ${isComparingOriginal ? "bg-[#FACC15] text-black" : "bg-white text-black"}`;
      zeCompareBtn.textContent = isComparingOriginal ? "👁 Showing Original" : "👁 Compare Original";
    }
    applyZoomTransform();
  }

  function renderZoomEditorThumbStrip() {
    if (!zeThumbStrip) return;
    zeThumbStrip.innerHTML = uploadedSlots.map((s) => {
      const st = getStyle(s.slotNum);
      const fObj = getFilterObj(st.filterId);
      const isActive = s.slotNum === activeSlotNum;
      return `
        <button type="button" data-ze-slot="${s.slotNum}"
          style="${isActive ? `border-color:${ACCENT};background:${ACCENT};` : ""}"
          class="relative shrink-0 rounded-lg border-2 p-0.5 transition-transform ${isActive ? "scale-105" : "border-black bg-white opacity-80 hover:opacity-100"}">
          <img src="${s.src}" alt="#${s.slotNum}" class="w-11 h-11 rounded-md bg-white"
            style="object-fit:${st.fitMode};object-position:${st.posX}% ${st.posY}%;filter:${fObj.css};" />
          <span class="absolute bottom-1 right-1 bg-black/85 text-white text-[9px] font-mono font-bold px-1 rounded">#${s.slotNum}</span>
        </button>`;
    }).join("");

    zeThumbStrip.querySelectorAll("button[data-ze-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSlotNum = Number(btn.dataset.zeSlot);
        isComparingOriginal = false;
        const st = getStyle(activeSlotNum);
        zoomLevel = st.zoom || 1;
        const vpW = zeImgViewport?.clientWidth || 1;
        const vpH = zeImgViewport?.clientHeight || 1;
        panX = ((st.panPctX || 0) / 100) * vpW;
        panY = ((st.panPctY || 0) / 100) * vpH;
        renderZoomEditor();
      });
    });
  }

  function renderZoomEditor() {
    const idx = uploadedSlots.findIndex((s) => s.slotNum === activeSlotNum);
    if (idx === -1) return;
    const slot = uploadedSlots[idx];
    const st = getStyle(slot.slotNum);

    if (zeSlotBadge) zeSlotBadge.textContent = formatSlotBadge(slot.slotNum);
    if (zeCountText) zeCountText.textContent = `${idx + 1} of ${uploadedSlots.length} uploaded`;
    if (zeCaptionInput && zeCaptionInput.value !== st.caption) zeCaptionInput.value = st.caption;

    if (zeFilterGrid) {
      zeFilterGrid.innerHTML = FILTERS.map((f) => {
        const active = f.id === st.filterId;
        return `
          <button type="button" data-ze-filter="${f.id}"
            style="${active ? `background:${ACCENT};color:${ACCENT_TEXT};` : ""}"
            class="brutal-btn flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 border-black text-center ${active ? "shadow-brutal-sm" : "bg-white hover:bg-[#FEFCE8] text-black"}">
            <img src="${slot.src}" alt="${f.label}"
              class="w-full h-12 rounded-md border border-black/30 bg-white"
              style="object-fit:${st.fitMode};object-position:${st.posX}% ${st.posY}%;filter:${f.css};" />
            <span class="text-[10px] font-extrabold uppercase leading-tight">${f.label}</span>
          </button>`;
      }).join("");

      zeFilterGrid.querySelectorAll("button[data-ze-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          getStyle(activeSlotNum).filterId = btn.dataset.zeFilter;
          isComparingOriginal = false;
          renderZoomEditor();
          scheduleSync();
        });
      });
    }

    if (zeFontRow) {
      zeFontRow.innerHTML = FONTS.map((fn) => {
        const active = fn.id === st.fontId;
        return `
          <button type="button" data-ze-font="${fn.id}"
            style="${active ? `color:${BADGE_TEXT};` : ""}"
            class="px-2.5 py-1 rounded-lg border-2 border-black text-[10px] font-extrabold uppercase ${active ? "bg-black" : "bg-white hover:bg-zinc-100"}">
            ${fn.label}
          </button>`;
      }).join("");

      zeFontRow.querySelectorAll("button[data-ze-font]").forEach((btn) => {
        btn.addEventListener("click", () => {
          getStyle(activeSlotNum).fontId = btn.dataset.zeFont;
          renderZoomEditor();
          scheduleSync();
        });
      });
    }

    updateZoomPreviewVisuals();
    renderZoomEditorThumbStrip();
  }

  // ================= MOUSE, TRACKPAD & MOBILE PINCH/PAN GESTURES =================
  const activePointers = new Map();
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let startPanX = 0;
  let startPanY = 0;
  let startPosX = 50;
  let startPosY = 50;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  function getPinchDistance() {
    const pts = [...activePointers.values()];
    return pts.length < 2 ? 0 : Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  zeImgViewport?.addEventListener("wheel", (e) => {
    e.preventDefault();
    setGestureTransition(false);
    const sensitivity = e.ctrlKey ? 0.012 : 0.0022;
    zoomLevel = Math.max(1, Math.min(2.5, zoomLevel - e.deltaY * sensitivity));
    const c = clampPan(panX, panY, zoomLevel);
    panX = c.x;
    panY = c.y;
    applyZoomTransform();
    scheduleSync();
  }, { passive: false });

  zeImgViewport?.addEventListener("pointerdown", (e) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    zeImgViewport.setPointerCapture?.(e.pointerId);
    setGestureTransition(false);

    if (activePointers.size === 1) {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startPanX = panX;
      startPanY = panY;
      const st = activeSlotNum !== null ? getStyle(activeSlotNum) : defaultStyle();
      startPosX = st.posX ?? 50;
      startPosY = st.posY ?? 50;
    } else if (activePointers.size === 2) {
      isDragging = false;
      pinchStartDist = getPinchDistance();
      pinchStartZoom = zoomLevel;
    }
  });

  zeImgViewport?.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && pinchStartDist > 0) {
      const dist = getPinchDistance();
      zoomLevel = Math.max(1, Math.min(2.5, pinchStartZoom * (dist / pinchStartDist)));
      const c = clampPan(panX, panY, zoomLevel);
      panX = c.x;
      panY = c.y;
      applyZoomTransform();
      scheduleSync();
      return;
    }

    if (activePointers.size === 1 && isDragging && activeSlotNum !== null) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const st = getStyle(activeSlotNum);

      if (zoomLevel <= 1.01 && st.fitMode === "cover" && zePreviewImg?.naturalWidth && zeImgViewport) {
        const vpW = zeImgViewport.clientWidth;
        const vpH = zeImgViewport.clientHeight;
        const imgRatio = zePreviewImg.naturalWidth / zePreviewImg.naturalHeight;
        const vpRatio = vpW / vpH;

        if (imgRatio < vpRatio) {
          const overflowY = (vpW / imgRatio) - vpH;
          if (overflowY > 1) st.posY = Math.max(0, Math.min(100, startPosY - (dy / overflowY) * 100));
        } else if (imgRatio > vpRatio) {
          const overflowX = (vpH * imgRatio) - vpW;
          if (overflowX > 1) st.posX = Math.max(0, Math.min(100, startPosX - (dx / overflowX) * 100));
        }
        applyZoomTransform();
        scheduleSync();
      } else if (zoomLevel > 1.01) {
        const c = clampPan(startPanX + dx, startPanY + dy, zoomLevel);
        panX = c.x;
        panY = c.y;
        applyZoomTransform();
        scheduleSync();
      }
    }
  });

  function handlePointerEnd(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const [rem] = activePointers.values();
      isDragging = true;
      startX = rem.x;
      startY = rem.y;
      startPanX = panX;
      startPanY = panY;
      const st = activeSlotNum !== null ? getStyle(activeSlotNum) : defaultStyle();
      startPosX = st.posX ?? 50;
      startPosY = st.posY ?? 50;
    } else {
      isDragging = false;
      pinchStartDist = 0;
      setGestureTransition(true);
    }
  }

  zeImgViewport?.addEventListener("pointerup", handlePointerEnd);
  zeImgViewport?.addEventListener("pointercancel", handlePointerEnd);
  zeImgViewport?.addEventListener("dblclick", () => {
    setGestureTransition(true);
    setZoom(zoomLevel > 1.1 ? 1 : 1.8);
  });

  // ================= BUTTON WIRING =================
  openZoomEditorBtn?.addEventListener("click", () => {
    if (uploadedSlots.length) openZoomEditor(uploadedSlots[0].slotNum);
  });
  zeCloseBtn?.addEventListener("click", closeZoomEditor);
  modal?.addEventListener("click", (e) => { if (e.target === modal) closeZoomEditor(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) closeZoomEditor();
  });

  function stepSlot(delta) {
    if (!uploadedSlots.length) return;
    const idx = uploadedSlots.findIndex((s) => s.slotNum === activeSlotNum);
    const nextIdx = (idx + delta + uploadedSlots.length) % uploadedSlots.length;
    activeSlotNum = uploadedSlots[nextIdx].slotNum;
    isComparingOriginal = false;
    const st = getStyle(activeSlotNum);
    zoomLevel = st.zoom || 1;
    const vpW = zeImgViewport?.clientWidth || 1;
    const vpH = zeImgViewport?.clientHeight || 1;
    panX = ((st.panPctX || 0) / 100) * vpW;
    panY = ((st.panPctY || 0) / 100) * vpH;
    renderZoomEditor();
  }

  zePrevBtn?.addEventListener("click", () => stepSlot(-1));
  zeNextBtn?.addEventListener("click", () => stepSlot(1));

  document.querySelectorAll(".ze-zoom-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      setGestureTransition(true);
      setZoom(parseFloat(btn.dataset.zoom));
    });
  });

  zeZoomSlider?.addEventListener("input", (e) => {
    setGestureTransition(false);
    setZoom(parseInt(e.target.value, 10) / 100);
  });

  zeModeCoverBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    getStyle(activeSlotNum).fitMode = "cover";
    renderZoomEditor();
    scheduleSync();
  });

  zeModeContainBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    const st = getStyle(activeSlotNum);
    st.fitMode = "contain";
    st.posX = 50;
    st.posY = 50;
    zoomLevel = 1;
    panX = 0;
    panY = 0;
    renderZoomEditor();
    scheduleSync();
  });

  document.querySelectorAll(".ze-pan-btn").forEach((btn) => {
    btn.addEventListener("click", () => nudgePan(btn.dataset.pan));
  });

  zeCompareBtn?.addEventListener("click", () => {
    isComparingOriginal = !isComparingOriginal;
    updateZoomPreviewVisuals();
  });

  zeCaptionInput?.addEventListener("input", (e) => {
    if (activeSlotNum === null) return;
    getStyle(activeSlotNum).caption = e.target.value;
    updateZoomPreviewVisuals();
    scheduleSync();
  });

  zeClearCaptionBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    getStyle(activeSlotNum).caption = "";
    if (zeCaptionInput) zeCaptionInput.value = "";
    updateZoomPreviewVisuals();
    scheduleSync();
  });

  zeApplyFilterAllBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    const fId = getStyle(activeSlotNum).filterId;
    uploadedSlots.forEach((s) => { getStyle(s.slotNum).filterId = fId; });
    renderZoomEditor();
    scheduleSync();
    showFeedback(`Applied "${getFilterObj(fId).label}" filter to all ${uploadedSlots.length} photos.`);
  });

  zeApplyFitAllBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    const mode = getStyle(activeSlotNum).fitMode;
    uploadedSlots.forEach((s) => {
      const st = getStyle(s.slotNum);
      st.fitMode = mode;
      if (mode === "contain") { st.posX = 50; st.posY = 50; st.zoom = 1; st.panPctX = 0; st.panPctY = 0; }
    });
    renderZoomEditor();
    scheduleSync();
    showFeedback(`Applied "${mode === "contain" ? "Fit Full (No Cut)" : "Fill & Pan"}" to all ${uploadedSlots.length} photos.`);
  });

  zeApplyTextAllBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    const cur = getStyle(activeSlotNum);
    uploadedSlots.forEach((s) => {
      const st = getStyle(s.slotNum);
      st.caption = cur.caption;
      st.fontId = cur.fontId;
    });
    renderZoomEditor();
    scheduleSync();
    showFeedback(cur.caption ? `Applied text "${cur.caption.trim()}" to all photos.` : "Cleared text on all photos.");
  });

  zeResetSlotBtn?.addEventListener("click", () => {
    if (activeSlotNum === null) return;
    slotStyles[activeSlotNum] = defaultStyle();
    isComparingOriginal = false;
    zoomLevel = 1;
    panX = 0;
    panY = 0;
    renderZoomEditor();
    scheduleSync();
    showFeedback(`Reset ${ITEM_WORD} #${activeSlotNum} back to Original.`);
  });

  document.getElementById("clearAllPhotosBtn")?.addEventListener("click", () => {
    setTimeout(() => {
      if (!uploadedSlots.length) Object.keys(slotStyles).forEach((k) => delete slotStyles[k]);
    }, 150);
  });

  // ================= CHECKOUT NOTES SYNC =================
  function buildCheckoutSummary() {
    const entries = [];
    uploadedSlots.forEach((s) => {
      const st = getStyle(s.slotNum);
      const parts = [];
      if (st.fitMode === "contain") parts.push("Fit Full (No Cut)");
      else if (Math.abs(st.posX - 50) > 1 || Math.abs(st.posY - 50) > 1) parts.push(`Pan (${Math.round(st.posX)}%,${Math.round(st.posY)}%)`);
      if ((st.zoom || 1) > 1.02) parts.push(`Zoom ${Math.round(st.zoom * 100)}%`);
      if (st.filterId !== "none") parts.push(getFilterObj(st.filterId).label);
      const txt = (st.caption || "").trim();
      if (txt) parts.push(`Text "${txt}" (${getFontObj(st.fontId).label})`);
      if (parts.length) entries.push(`#${s.slotNum}: ${parts.join(", ")}`);
    });
    return entries.length ? `[${NOTE_PREFIX} Customizations: ${entries.join(" | ")}]` : "";
  }

  function syncStyleIntoCheckout() {
    const summaryTag = buildCheckoutSummary();
    const badge = document.getElementById("checkoutStyleSummary");
    if (badge) {
      if (summaryTag) {
        badge.textContent = summaryTag.replace(/^\[|\]$/g, "");
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
    const notesEl = document.getElementById("orderNotes");
    if (notesEl) {
      const rx = new RegExp(`\\[${NOTE_PREFIX} (?:Style|Customizations):[^\\]]*\\]\\s*`, "g");
      const cleaned = notesEl.value.replace(rx, "").trim();
      notesEl.value = summaryTag ? (cleaned ? `${summaryTag}\n${cleaned}` : summaryTag) : cleaned;
    }
  }

  document.getElementById("openCheckoutModalBtn")?.addEventListener("click", syncStyleIntoCheckout);
  document.getElementById("submitCustomOrderBtn")?.addEventListener("click", syncStyleIntoCheckout, true);

  if (previewContainer) {
    observer = new MutationObserver((mutations) => {
      const hasExternalChange = mutations.some((m) => {
        const cls = m.target?.classList;
        return !(cls?.contains(CAPTION_CLASS) || cls?.contains("pnp-slot-edit-btn"));
      });
      if (hasExternalChange) scheduleSync();
    });
    observer.observe(previewContainer, { childList: true, subtree: true });
  }
// ================= PRINT-READY CANVAS BAKER (FOR GOOGLE DRIVE UPLOAD) =================
  function loadImageAsync(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });
  }

  window.pnpBakeSlotToDataURL = async function (slotNum, fallbackSrc = "") {
    const slot = uploadedSlots.find((s) => s.slotNum === Number(slotNum));
    const src = slot?.src || fallbackSrc;
    if (!src) return null;

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const img = await loadImageAsync(src);
    const st = getStyle(Number(slotNum));
    const filterCss = getFilterObj(st.filterId).css || "none";
    const caption = (st.caption || "").trim();

    // 300 DPI print-ready canvas sizing (matches preview aspect ratio exactly)
    const canvas = document.createElement("canvas");
    let boxX, boxY, boxW, boxH;

    if (isStrip) {
      boxW = 1000;
      boxH = 900; // exact 4 : 3.6 ratio
      boxX = 0;
      boxY = 0;
      canvas.width = boxW;
      canvas.height = caption ? boxH + 140 : boxH;
    } else {
      // Polaroid 3.5 x 4.2 inch @ 300 DPI = 1050 x 1260 px (with white border + caption chin)
      canvas.width = 1050;
      canvas.height = 1260;
      boxX = 65;
      boxY = 65;
      boxW = 920;
      boxH = Math.round(boxW * (4.3 / 4)); // exact 4 : 4.3 ratio (989 px)
    }

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Compute base Fit Full (contain) vs Fill & Pan (cover) rect
    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;
    let drawW, drawH, drawX, drawY;

    if (st.fitMode === "contain") {
      const scale = Math.min(boxW / imgW, boxH / imgH);
      drawW = imgW * scale;
      drawH = imgH * scale;
      drawX = (boxW - drawW) / 2;
      drawY = (boxH - drawH) / 2;
    } else {
      const scale = Math.max(boxW / imgW, boxH / imgH);
      drawW = imgW * scale;
      drawH = imgH * scale;
      drawX = (boxW - drawW) * ((st.posX ?? 50) / 100);
      drawY = (boxH - drawH) * ((st.posY ?? 50) / 100);
    }

    // Clip to photo frame and apply exact Pan + Zoom + Filter
    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX, boxY, boxW, boxH);
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(boxX, boxY, boxW, boxH);

    if ("filter" in ctx) ctx.filter = filterCss;
    const cx = boxX + boxW / 2;
    const cy = boxY + boxH / 2;
    const tx = ((st.panPctX || 0) / 100) * boxW;
    const ty = ((st.panPctY || 0) / 100) * boxH;
    const z = st.zoom || 1;

    ctx.translate(cx + tx, cy + ty);
    ctx.scale(z, z);
    ctx.translate(-boxW / 2, -boxH / 2);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Draw bottom text / caption if present
    if (caption) {
      ctx.filter = "none";
      ctx.fillStyle = "#18181b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let textToDraw = caption;
      if (st.fontId === "mono") {
        ctx.font = '700 34px "JetBrains Mono", monospace';
        textToDraw = caption.toUpperCase();
      } else if (st.fontId === "clean") {
        ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
      } else {
        ctx.font = '700 66px "Caveat", cursive, sans-serif';
      }

      const chinTop = boxY + boxH;
      const chinCenterY = chinTop + (canvas.height - chinTop) / 2;
      ctx.fillText(textToDraw, canvas.width / 2, chinCenterY, canvas.width - 110);
    }

    return canvas.toDataURL("image/jpeg", 0.92);
  };
  syncPreview();
})();
