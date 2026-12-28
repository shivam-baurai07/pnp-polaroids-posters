// ============================================================
// pnp — Posters N Polaroids | Shared Polaroid & Photostrip Engine
// ============================================================

const CUSTOM_CONFIG = {
  BRAND_NAME: "pnp (Posters N Polaroids)",
  WHATSAPP_NUMBER: "918384835221", // Replace with your WhatsApp number (91 + 10 digits)
  CUSTOM_API_URL: "https://script.google.com/macros/s/AKfycbymYRFI05U8uD4cMwTqpTj8NnmqJVHPhvjLUAoy5YW60cFZ5b0A04w7nNfCzd5j5cQn/exec",
  MAX_UPLOAD_DIM: 1200, // Sharp 300 DPI for 3.5x4.2" & 4.9x18.9cm (~250 KB/photo)
  JPEG_QUALITY: 0.88,
};

// Default fallback pricing (synced live from Pack_Pricing tab when CUSTOM_API_URL is set)
const DEFAULT_PACKS = [
  { Pack_ID: "POL-10", Product_Type: "Polaroid", Pack_Name: "String Wall", Units: 10, Unit_Label: "PRINTS", Photos_Required: 10, Size_Spec: '3.5 x 4.2" (8.9 x 10.7 cm)', Base_Price: 109, Discount_Pct: 0, Final_Price: 109, Per_Unit_Price: 10.9, Badge: "", Active: true },
  { Pack_ID: "POL-20", Product_Type: "Polaroid", Pack_Name: "Heart Wall", Units: 20, Unit_Label: "PRINTS", Photos_Required: 20, Size_Spec: '3.5 x 4.2" (8.9 x 10.7 cm)', Base_Price: 199, Discount_Pct: 0, Final_Price: 199, Per_Unit_Price: 9.95, Badge: "MOST POPULAR", Active: true },
  { Pack_ID: "POL-50", Product_Type: "Polaroid", Pack_Name: "Mega Collage", Units: 50, Unit_Label: "PRINTS", Photos_Required: 50, Size_Spec: '3.5 x 4.2" (8.9 x 10.7 cm)', Base_Price: 419, Discount_Pct: 0, Final_Price: 419, Per_Unit_Price: 8.38, Badge: "BEST VALUE", Active: true },
  { Pack_ID: "STR-03", Product_Type: "Photostrip", Pack_Name: "3 Strips", Units: 3, Unit_Label: "STRIPS", Photos_Required: 9, Size_Spec: "4.9 x 18.9 cm (3 photos/strip)", Base_Price: 75, Discount_Pct: 0, Final_Price: 75, Per_Unit_Price: 25, Badge: "", Active: true },
  { Pack_ID: "STR-06", Product_Type: "Photostrip", Pack_Name: "6 Strips", Units: 6, Unit_Label: "STRIPS", Photos_Required: 18, Size_Spec: "4.9 x 18.9 cm (3 photos/strip)", Base_Price: 130, Discount_Pct: 0, Final_Price: 130, Per_Unit_Price: 21.67, Badge: "MOST POPULAR", Active: true },
  { Pack_ID: "STR-12", Product_Type: "Photostrip", Pack_Name: "12 Strips", Units: 12, Unit_Label: "STRIPS", Photos_Required: 36, Size_Spec: "4.9 x 18.9 cm (3 photos/strip)", Base_Price: 219, Discount_Pct: 0, Final_Price: 219, Per_Unit_Price: 18.25, Badge: "BEST VALUE", Active: true },
];

const PRODUCT_TYPE = document.body.dataset.product || "Polaroid";
let availablePacks = [];
let selectedPack = null;
let slotPhotos = []; // Array of { file, previewUrl } or null
let activeSingleSlotIndex = 0;

document.addEventListener("DOMContentLoaded", () => {
  wireEvents();
  loadLivePacks();
});

function wireEvents() {
  document.getElementById("bulkUploadBtn").addEventListener("click", () => {
    document.getElementById("bulkFileInput").click();
  });

  document.getElementById("bulkFileInput").addEventListener("change", (e) => {
    handleBulkFiles(Array.from(e.target.files || []));
    e.target.value = "";
  });

  document.getElementById("singleFileInput").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) assignPhotoToSlot(activeSingleSlotIndex, file);
    e.target.value = "";
  });

  document.getElementById("clearAllPhotosBtn").addEventListener("click", () => {
    clearAllSlotPhotos();
  });

  document.getElementById("openCheckoutModalBtn").addEventListener("click", openCheckoutModal);
  document.getElementById("closeCheckoutModalBtn").addEventListener("click", closeCheckoutModal);
  document.getElementById("submitCustomOrderBtn").addEventListener("click", submitCustomOrder);
}

// ============================================================
// LIVE PACK PRICING LOADER (Pack_Pricing Tab)
// ============================================================
async function loadLivePacks() {
  const badge = document.getElementById("pricingSyncBadge");
  const isConfigured =
    CUSTOM_CONFIG.CUSTOM_API_URL &&
    CUSTOM_CONFIG.CUSTOM_API_URL.startsWith("http") &&
    !CUSTOM_CONFIG.CUSTOM_API_URL.includes("PASTE_YOUR");

  let rawPacks = DEFAULT_PACKS;

  if (isConfigured) {
    try {
      const res = await fetch(CUSTOM_CONFIG.CUSTOM_API_URL);
      const data = await res.json();
      if (data.ok && Array.isArray(data.packs) && data.packs.length) {
        rawPacks = data.packs;
        badge.textContent = "🟢 LIVE PRICES";
        badge.className = "text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[#A3E635] border-2 border-black";
      }
    } catch (err) {
      console.warn("Using default pack pricing:", err);
      badge.textContent = "OFFLINE PRICES";
    }
  } else {
    badge.textContent = "DEFAULT PRICES";
    badge.className = "text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[#FACC15] border-2 border-black";
  }

  availablePacks = rawPacks
    .filter((p) => String(p.Product_Type).toLowerCase() === PRODUCT_TYPE.toLowerCase())
    .filter((p) => String(p.Active).toUpperCase() !== "FALSE")
    .map((p) => {
      const units = Number(p.Units);
      const base = Number(p.Base_Price);
      const disc = Number(p.Discount_Pct || 0);
      const finalP = Number(p.Final_Price || Math.round(base * (1 - disc / 100)));
      const perUnit = Number(p.Per_Unit_Price || (finalP / units).toFixed(2));
      return {
        ...p,
        Units: units,
        Photos_Required: Number(p.Photos_Required || units),
        Base_Price: base,
        Discount_Pct: disc,
        Final_Price: finalP,
        Per_Unit_Price: perUnit,
      };
    });

  if (availablePacks.length) {
    selectPack(availablePacks[0].Pack_ID);
  }
}

// ============================================================
// PACK CARDS & SELECTION
// ============================================================
function selectPack(packId) {
  const nextPack = availablePacks.find((p) => p.Pack_ID === packId);
  if (!nextPack) return;

  // Preserve already-uploaded photos up to the new pack's slot count
  const prevPhotos = slotPhotos.filter(Boolean);
  selectedPack = nextPack;
  slotPhotos = new Array(selectedPack.Photos_Required).fill(null);
  prevPhotos.slice(0, selectedPack.Photos_Required).forEach((item, idx) => {
    slotPhotos[idx] = item;
  });

  renderPackCards();
  renderVisualPreview();
  updateCountersAndStickyBar();
}

function renderPackMiniThumb(pack) {
  if (pack.Pack_ID === "POL-10") {
    return `
      <div class="w-full h-24 bg-[#EFE9DF] rounded-xl border border-black/20 flex flex-col justify-center gap-2 p-3">
        <div class="border-t border-[#b08968] flex justify-center gap-1.5 pt-1">${"<div class='w-5 h-6 bg-[#FACC15] border border-white border-b-4 shadow-sm'></div>".repeat(5)}</div>
        <div class="border-t border-[#b08968] flex justify-center gap-1.5 pt-1">${"<div class='w-5 h-6 bg-[#FACC15] border border-white border-b-4 shadow-sm'></div>".repeat(5)}</div>
      </div>`;
  }
  if (pack.Pack_ID === "POL-20") {
    const heartRows = [
      [0, 1, 1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
    ];
    return `
      <div class="w-full h-24 bg-[#EFE9DF] rounded-xl border border-black/20 flex items-center justify-center p-2">
        <div class="grid grid-cols-7 gap-0.5">
          ${heartRows.flat().map((v) => v ? `<div class="w-2.5 h-3 bg-white border border-black/40 rounded-[1px]"></div>` : `<div class="w-2.5 h-3"></div>`).join("")}
        </div>
      </div>`;
  }
  if (pack.Pack_ID === "POL-50") {
    return `
      <div class="w-full h-24 bg-[#EFE9DF] rounded-xl border border-black/20 flex items-center justify-center p-2">
        <div class="grid grid-cols-10 gap-0.5">${"<div class='w-2.5 h-3 bg-white border border-black/40 rounded-[1px]'></div>".repeat(50)}</div>
      </div>`;
  }
  // Photostrip previews (3, 6, 12 strips)
  const count = Math.min(pack.Units, 12);
  const cols = count <= 3 ? "grid-cols-3" : "grid-cols-6";
  return `
    <div class="w-full h-24 bg-[#EFE9DF] rounded-xl border border-black/20 flex items-center justify-center p-2">
      <div class="grid ${cols} gap-1.5">
        ${Array.from({ length: count }).map(() => `
          <div class="bg-white border border-black/40 p-[2px] pb-1.5 flex flex-col gap-[1px]">
            <div class="w-3.5 h-2.5 bg-[#FACC15]"></div>
            <div class="w-3.5 h-2.5 bg-[#FACC15]"></div>
            <div class="w-3.5 h-2.5 bg-[#FACC15]"></div>
          </div>`).join("")}
      </div>
    </div>`;
}

function renderPackCards() {
  const grid = document.getElementById("packCardsGrid");
  grid.innerHTML = availablePacks
    .map((p) => {
      const isSelected = selectedPack && p.Pack_ID === selectedPack.Pack_ID;
      const unitWord = p.Unit_Label === "STRIPS" ? "strip" : "print";
      const hasDiscount = p.Discount_Pct > 0;

      return `
      <div onclick="selectPack('${p.Pack_ID}')"
        class="relative cursor-pointer rounded-2xl border-[3px] ${isSelected ? "border-black bg-[#FEFCE8] shadow-brutal" : "border-black/50 bg-white hover:border-black"} p-3.5 transition-all flex flex-col justify-between gap-3">
        ${p.Badge ? `<span class="absolute -top-3 left-3 bg-black text-[#FACC15] px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase">★ ${p.Badge}</span>` : ""}

        ${renderPackMiniThumb(p)}

        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="text-base font-extrabold">${p.Pack_Name}</h3>
            <p class="text-[11px] font-mono font-bold text-zinc-600">${p.Units} ${p.Unit_Label} • ${p.Photos_Required} PHOTOS</p>
          </div>
          <span class="w-6 h-6 rounded-full border-2 border-black flex items-center justify-center text-xs font-extrabold ${isSelected ? "bg-black text-[#FACC15]" : "bg-white"}">
            ${isSelected ? "✓" : ""}
          </span>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-black/15">
          <div class="flex items-baseline gap-1.5">
            <span class="text-xl font-extrabold font-mono">₹${p.Final_Price}</span>
            ${hasDiscount ? `<span class="text-xs line-through text-zinc-400 font-mono">₹${p.Base_Price}</span>` : ""}
            ${hasDiscount ? `<span class="bg-[#22C55E] text-black border border-black px-1.5 py-0.5 rounded text-[9px] font-extrabold">SAVE ${p.Discount_Pct}%</span>` : ""}
          </div>
          <span class="bg-[#15803D] text-white px-2 py-0.5 rounded-md text-[10px] font-mono font-bold">₹${p.Per_Unit_Price}/${unitWord}</span>
        </div>
      </div>`;
    })
    .join("");
}

// ============================================================
// PHOTO ASSIGNMENT & VISUAL WALL / STRIP PREVIEW
// ============================================================
function handleBulkFiles(files) {
  if (!files.length || !selectedPack) return;
  let fileIdx = 0;

  // Fill empty slots first
  for (let i = 0; i < slotPhotos.length && fileIdx < files.length; i++) {
    if (!slotPhotos[i]) {
      slotPhotos[i] = { file: files[fileIdx], previewUrl: URL.createObjectURL(files[fileIdx]) };
      fileIdx++;
    }
  }
  // If user selected more files and all were full, overwrite from slot 0
  for (let i = 0; i < slotPhotos.length && fileIdx < files.length; i++) {
    if (slotPhotos[i]?.previewUrl) URL.revokeObjectURL(slotPhotos[i].previewUrl);
    slotPhotos[i] = { file: files[fileIdx], previewUrl: URL.createObjectURL(files[fileIdx]) };
    fileIdx++;
  }

  renderVisualPreview();
  updateCountersAndStickyBar();
}

function triggerSingleSlotUpload(idx) {
  activeSingleSlotIndex = idx;
  document.getElementById("singleFileInput").click();
}

function assignPhotoToSlot(idx, file) {
  if (slotPhotos[idx]?.previewUrl) URL.revokeObjectURL(slotPhotos[idx].previewUrl);
  slotPhotos[idx] = { file, previewUrl: URL.createObjectURL(file) };
  renderVisualPreview();
  updateCountersAndStickyBar();
}

function removePhotoFromSlot(idx) {
  if (slotPhotos[idx]?.previewUrl) URL.revokeObjectURL(slotPhotos[idx].previewUrl);
  slotPhotos[idx] = null;
  renderVisualPreview();
  updateCountersAndStickyBar();
}

function clearAllSlotPhotos() {
  slotPhotos.forEach((item) => {
    if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
  });
  slotPhotos = new Array(selectedPack.Photos_Required).fill(null);
  renderVisualPreview();
  updateCountersAndStickyBar();
}

function renderPolaroidSlotCard(idx, compact = false) {
  const item = slotPhotos[idx];
  const padClass = compact ? "p-1 pb-3" : "p-2 pb-6";
  const tilt = idx % 2 === 0 ? "-rotate-1" : "rotate-1";

  return `
    <div onclick="triggerSingleSlotUpload(${idx})"
      class="relative bg-white ${padClass} rounded-[3px] shadow-md border border-black/25 cursor-pointer group hover:scale-[1.03] transition-transform ${compact ? "" : tilt}">
      ${!compact ? `<div class="absolute -top-2.5 left-1/2 -translate-x-1/2 w-2 h-4 bg-[#D4A373] border border-black/40 rounded-[1px]"></div>` : ""}
      <div class="relative aspect-[35/36] bg-[#F5F0E8] border border-dashed border-black/30 overflow-hidden flex items-center justify-center">
        ${
          item
            ? `<img src="${item.previewUrl}" class="w-full h-full object-cover" />
               <button onclick="event.stopPropagation(); removePhotoFromSlot(${idx})" type="button"
                 class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white text-[10px] font-bold flex items-center justify-center">✕</button>`
            : `<span class="${compact ? "w-5 h-5 text-[10px]" : "w-7 h-7 text-sm"} rounded-full bg-black text-[#FACC15] font-extrabold flex items-center justify-center">+</span>`
        }
      </div>
      <span class="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-mono text-zinc-400">#${idx + 1}</span>
    </div>`;
}

function renderVisualPreview() {
  const wrap = document.getElementById("visualPreviewContainer");
  if (!selectedPack) return;

  // POLAROID: String Wall (2 rows × 5)
  if (selectedPack.Pack_ID === "POL-10") {
    wrap.innerHTML = `
      <div class="space-y-8 min-w-[540px]">
        <div class="relative pt-3">
          <div class="absolute top-2 inset-x-0 border-t-2 border-[#B08968]"></div>
          <div class="grid grid-cols-5 gap-4">
            ${[0, 1, 2, 3, 4].map((i) => renderPolaroidSlotCard(i, false)).join("")}
          </div>
        </div>
        <div class="relative pt-3">
          <div class="absolute top-2 inset-x-0 border-t-2 border-[#B08968]"></div>
          <div class="grid grid-cols-5 gap-4">
            ${[5, 6, 7, 8, 9].map((i) => renderPolaroidSlotCard(i, false)).join("")}
          </div>
        </div>
      </div>`;
    return;
  }

  // POLAROID: Heart Wall (20 exact slots in a symmetrical 7-column heart)
  if (selectedPack.Pack_ID === "POL-20") {
    const mask = [
      0, 1, 1, 0, 1, 1, 0,
      1, 1, 1, 1, 1, 1, 1,
      0, 1, 1, 1, 1, 1, 0,
      0, 0, 1, 1, 1, 0, 0,
      0, 0, 0, 1, 0, 0, 0,
    ];
    let slotIdx = 0;
    wrap.innerHTML = `
      <div class="grid grid-cols-7 gap-2.5 max-w-3xl mx-auto min-w-[520px]">
        ${mask.map((filled) => (filled ? renderPolaroidSlotCard(slotIdx++, true) : `<div></div>`)).join("")}
      </div>`;
    return;
  }

  // POLAROID: Mega Collage (50 slots)
  if (selectedPack.Pack_ID === "POL-50") {
    wrap.innerHTML = `
      <div class="grid grid-cols-5 sm:grid-cols-10 gap-2">
        ${Array.from({ length: 50 }).map((_, i) => renderPolaroidSlotCard(i, true)).join("")}
      </div>`;
    return;
  }

  // PHOTOSTRIPS: 3, 6, or 12 vertical strips (3 photos per strip)
  const stripsCount = selectedPack.Units;
  wrap.innerHTML = `
    <div class="flex flex-wrap justify-center gap-5">
      ${Array.from({ length: stripsCount })
        .map((_, stripIdx) => {
          const base = stripIdx * 3;
          return `
          <div class="relative w-32 bg-white border border-black/30 shadow-md p-2 pb-6 flex flex-col gap-2">
            <!-- Yellow Masking Tape -->
            <div class="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#FDE68A]/90 border border-black/15 -rotate-2"></div>
            ${[0, 1, 2]
              .map((offset) => {
                const idx = base + offset;
                const item = slotPhotos[idx];
                return `
                <div onclick="triggerSingleSlotUpload(${idx})"
                  class="relative aspect-square bg-[#F5F0E8] border border-dashed border-black/30 overflow-hidden flex items-center justify-center cursor-pointer hover:bg-[#FEFCE8]">
                  ${
                    item
                      ? `<img src="${item.previewUrl}" class="w-full h-full object-cover" />
                         <button onclick="event.stopPropagation(); removePhotoFromSlot(${idx})" type="button"
                           class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white text-[10px] font-bold flex items-center justify-center">✕</button>`
                      : `<span class="w-6 h-6 rounded-full bg-black text-[#FACC15] font-extrabold text-xs flex items-center justify-center">+</span>`
                  }
                </div>`;
              })
              .join("")}
            <p class="text-[9px] font-mono text-center text-zinc-400 pt-1">pnp • strip #${stripIdx + 1}</p>
          </div>`;
        })
        .join("")}
    </div>`;
}

function updateCountersAndStickyBar() {
  if (!selectedPack) return;
  const filled = slotPhotos.filter(Boolean).length;
  const total = selectedPack.Photos_Required;
  const pct = Math.round((filled / total) * 100);

  document.getElementById("bulkUploadTitle").textContent = `Upload all ${total} photos at once`;
  document.getElementById("photoCounterText").textContent = `${filled} / ${total} photos added`;
  document.getElementById("photoProgressBar").style.width = `${pct}%`;
  document.getElementById("stickyProgressText").textContent = `${filled} / ${total} photos added • ${selectedPack.Pack_Name}`;
  document.getElementById("stickyFinalPrice").textContent = `₹${selectedPack.Final_Price}`;

  const baseEl = document.getElementById("stickyBasePrice");
  const saveEl = document.getElementById("stickySavingsText");
  if (selectedPack.Discount_Pct > 0) {
    baseEl.textContent = `₹${selectedPack.Base_Price}`;
    baseEl.classList.remove("hidden");
    saveEl.textContent = `You save ₹${selectedPack.Base_Price - selectedPack.Final_Price}`;
    saveEl.classList.remove("hidden");
  } else {
    baseEl.classList.add("hidden");
    saveEl.classList.add("hidden");
  }
}

// ============================================================
// CLIENT-SIDE CANVAS RESIZE (1200px JPEG, 300 DPI Print Quality)
// ============================================================
function resizeImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      const maxDim = CUSTOM_CONFIG.MAX_UPLOAD_DIM;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", CUSTOM_CONFIG.JPEG_QUALITY));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

// ============================================================
// CHECKOUT MODAL + APPS SCRIPT DRIVE UPLOAD + WHATSAPP
// ============================================================
function openCheckoutModal() {
  const filled = slotPhotos.filter(Boolean).length;
  if (filled === 0) {
    alert("Please upload at least 1 photo before ordering.");
    return;
  }
  if (filled < selectedPack.Photos_Required) {
    const proceed = confirm(
      `You added ${filled} of ${selectedPack.Photos_Required} photos. Continue anyway? (You can also cancel and fill the remaining slots.)`
    );
    if (!proceed) return;
  }

  document.getElementById("checkoutPackSummary").innerHTML = `
    <div class="flex items-center justify-between">
      <span>${selectedPack.Pack_Name} (${selectedPack.Units} ${selectedPack.Unit_Label}) • ${filled} photos</span>
      <span class="font-mono text-base">₹${selectedPack.Final_Price}</span>
    </div>`;

  document.getElementById("checkoutFormView").classList.remove("hidden");
  document.getElementById("checkoutProgressView").classList.add("hidden");
  document.getElementById("uploadCompleteActions").classList.add("hidden");
  document.getElementById("checkoutModal").classList.remove("hidden");
}

function closeCheckoutModal() {
  document.getElementById("checkoutModal").classList.add("hidden");
}

async function submitCustomOrder() {
  const customerName = document.getElementById("orderName").value.trim();
  const hostelRoom = document.getElementById("orderHostel").value.trim();
  const phone = document.getElementById("orderPhone").value.trim();
  const notes = document.getElementById("orderNotes").value.trim();

  if (!customerName || !hostelRoom || !phone) {
    alert("Please enter your Name, Hostel & Room No., and Phone Number.");
    return;
  }

 const rawSlots = slotPhotos
      .map((item, idx) => (item ? { slotNum: idx + 1, item } : null))
      .filter(Boolean);

    document.getElementById("checkoutFormView").classList.add("hidden");
    document.getElementById("checkoutProgressView").classList.remove("hidden");
    const headline = document.getElementById("uploadStatusHeadline");
    const detail = document.getElementById("uploadStatusDetail");
    const bar = document.getElementById("uploadModalProgressBar");

    if (headline) headline.textContent = "Preparing cropped & edited photos...";

    const photosToUpload = [];
    for (const entry of rawSlots) {
      let finalFile = entry.item.file;
      if (typeof window.pnpBakeSlotToDataURL === "function") {
        try {
          const fallbackUrl = entry.item.previewUrl || entry.item.dataUrl || "";
          const bakedDataUrl = await window.pnpBakeSlotToDataURL(entry.slotNum, fallbackUrl);
          if (bakedDataUrl) {
            const blob = await (await fetch(bakedDataUrl)).blob();
            const baseName = (entry.item.file?.name || `photo_${entry.slotNum}`).replace(/\.[^.]+$/, "");
            finalFile = new File([blob], `${baseName}_edited.jpg`, { type: "image/jpeg" });
          }
        } catch (err) {
          console.warn(`Bake failed for slot #${entry.slotNum}, using original file:`, err);
        }
      }
      photosToUpload.push({ slotNum: entry.slotNum, file: finalFile });
    }

  const apiReady =
    CUSTOM_CONFIG.CUSTOM_API_URL &&
    CUSTOM_CONFIG.CUSTOM_API_URL.startsWith("http") &&
    !CUSTOM_CONFIG.CUSTOM_API_URL.includes("PASTE_YOUR");

  let orderId = "PNP-LOCAL";
  let folderUrl = "(Apps Script URL not connected yet — please send photos in this WhatsApp chat)";

  try {
    if (apiReady) {
      headline.textContent = "Creating your print folder...";
      bar.style.width = "10%";

      // Plain-text JSON body avoids CORS preflight issues with Google Apps Script
      const initRes = await fetch(CUSTOM_CONFIG.CUSTOM_API_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "init_order",
          productType: PRODUCT_TYPE,
          packId: selectedPack.Pack_ID,
          packName: selectedPack.Pack_Name,
          units: selectedPack.Units,
          photoCount: photosToUpload.length,
          basePrice: selectedPack.Base_Price,
          discountPct: selectedPack.Discount_Pct,
          finalTotal: selectedPack.Final_Price,
          customerName,
          hostelRoom,
          phone,
          notes,
        }),
      });
      const initData = await initRes.json();
      if (!initData.ok) throw new Error(initData.error || "Could not initialize order.");

      orderId = initData.orderId;
      folderUrl = initData.folderUrl;

      // Upload each resized photo sequentially
      for (let i = 0; i < photosToUpload.length; i++) {
        const entry = photosToUpload[i];
        headline.textContent = `Uploading photo ${i + 1} / ${photosToUpload.length}...`;
        detail.textContent = `Optimizing & saving Slot #${entry.slotNum} in print quality`;
        bar.style.width = `${15 + Math.round(((i + 1) / photosToUpload.length) * 80)}%`;

        const base64 = await resizeImageToBase64(entry.file);
        const fileName = `${String(entry.slotNum).padStart(2, "0")}_${selectedPack.Pack_ID}.jpg`;

        const upRes = await fetch(CUSTOM_CONFIG.CUSTOM_API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "upload_photo",
            folderId: initData.folderId,
            fileName,
            base64,
          }),
        });
        const upData = await upRes.json();
        if (!upData.ok) throw new Error(upData.error || `Upload failed on photo ${i + 1}`);
      }
    }

    bar.style.width = "100%";
    headline.textContent = `✅ Order ${orderId} Ready!`;
    detail.textContent = "Opening WhatsApp with your order summary & photo folder link...";

    const waLines = [
      `📸 *NEW ${PRODUCT_TYPE.toUpperCase()} ORDER — ${CUSTOM_CONFIG.BRAND_NAME}*`,
      `🆔 Order ID: *${orderId}*`,
      `📦 Pack: ${selectedPack.Pack_Name} (${selectedPack.Units} ${selectedPack.Unit_Label})`,
      `🖼️ Photos Uploaded: ${photosToUpload.length} / ${selectedPack.Photos_Required}`,
      `💰 Total: *₹${selectedPack.Final_Price}*${selectedPack.Discount_Pct > 0 ? ` (${selectedPack.Discount_Pct}% OFF)` : ""}`,
      `👤 Name: ${customerName}`,
      `🏠 Hostel/Room: ${hostelRoom}`,
      `📞 Phone: ${phone}`,
      notes ? `📝 Notes: ${notes}` : "",
      `📂 *Print Photos Link:* ${folderUrl}`,
    ].filter(Boolean);

    const waUrl = `https://wa.me/${CUSTOM_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(waLines.join("\n"))}`;

    document.getElementById("manualWhatsAppLink").href = waUrl;
    const driveLinkEl = document.getElementById("manualDriveLink");
    if (folderUrl.startsWith("http")) {
      driveLinkEl.href = folderUrl;
      driveLinkEl.classList.remove("hidden");
    } else {
      driveLinkEl.classList.add("hidden");
    }
    document.getElementById("uploadCompleteActions").classList.remove("hidden");

    const addBagBtn = document.getElementById("addCustomPackToBagBtn");
    if (addBagBtn && window.PnpBag) {
      addBagBtn.disabled = false;
      addBagBtn.textContent = "+ Add Pack to Unified Bag";
      addBagBtn.onclick = () => {
        window.PnpBag.add({
          kind: `custom_${PRODUCT_TYPE.toLowerCase()}`,
          title: `${selectedPack.Pack_Name} (${PRODUCT_TYPE} • ${orderId})`,
          details: `${photosToUpload.length}/${selectedPack.Photos_Required} photos uploaded`,
          qty: 1,
          unitPrice: selectedPack.Final_Price,
          lineTotal: selectedPack.Final_Price,
          a6Count: PRODUCT_TYPE === "Polaroid" ? selectedPack.Units : 0,
          driveFolderUrl: folderUrl.startsWith("http") ? folderUrl : "",
        });
        addBagBtn.textContent = "✓ Added to Unified Bag";
        addBagBtn.disabled = true;
      };
    }

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (err) {
    console.error(err);
    headline.textContent = "❌ Upload Interrupted";
    detail.textContent = err.message || "Network error. Please retry.";
    document.getElementById("checkoutFormView").classList.remove("hidden");
  }
}
