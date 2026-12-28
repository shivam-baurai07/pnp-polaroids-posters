const PNP_BAG_KEY = "pnp_master_bag_v1";
const PNP_BAG_API = {
  ORDER_API_URL: "https://script.google.com/macros/s/AKfycbymYRFI05U8uD4cMwTqpTj8NnmqJVHPhvjLUAoy5YW60cFZ5b0A04w7nNfCzd5j5cQn/exec",
  WHATSAPP_NUMBER: "918384835221",
  BRAND_NAME: "pnp (Posters N Polaroids)",
};

window.PnpBag = {
  read() {
    try {
      const data = JSON.parse(localStorage.getItem(PNP_BAG_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  },
  write(items) {
    localStorage.setItem(PNP_BAG_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("pnp:bag-updated", { detail: items }));
  },
  add(item) {
    const items = this.read();
    const match = item.mergeKey ? items.find((x) => x.mergeKey === item.mergeKey) : null;
    if (match) {
      match.qty += item.qty || 1;
      match.a6Count = (match.a6Count || 0) + (item.a6Count || 0);
      match.a4Count = (match.a4Count || 0) + (item.a4Count || 0);
      match.a3Count = (match.a3Count || 0) + (item.a3Count || 0);
      match.lineTotal = match.qty * match.unitPrice;
    } else {
      items.push({
        ...item,
        id: item.id || `pnp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        mergeKey: item.mergeKey || "",
        kind: item.kind || "item",
        code: item.code || "",
        size: item.size || "",
        title: item.title,
        details: item.details || "",
        image: item.image || "",
        qty: item.qty || 1,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal ?? item.unitPrice * (item.qty || 1),
        a6Count: item.a6Count || 0,
        a4Count: item.a4Count || 0,
        a3Count: item.a3Count || 0,
        driveFolderUrl: item.driveFolderUrl || "",
      });
    }
    this.write(items);
    return items;
  },
  remove(index) {
    const items = this.read();
    items.splice(index, 1);
    this.write(items);
    return items;
  },
  clear() {
    this.write([]);
  },
  totals() {
    const items = this.read();
    const count = items.reduce((s, i) => s + (i.qty || 1), 0);
    const total = items.reduce((s, i) => s + (i.lineTotal ?? i.unitPrice * (i.qty || 1)), 0);
    const a6Qty = items.reduce((s, i) => s + (i.a6Count || 0), 0);
    const a4Qty = items.reduce((s, i) => s + (i.a4Count || 0), 0);
    const a3Qty = items.reduce((s, i) => s + (i.a3Count || 0), 0);
    const freebie = total > 149 ? "3 FREE A6 (In-Stock)" : total > 99 ? "2 FREE A6 (In-Stock)" : "None";
    return { count, total, a6Qty, a4Qty, a3Qty, freebie };
  },
  checkout({ name, hostel, phone, notes = "" }) {
    const items = this.read();
    if (!items.length) return { ok: false, reason: "empty" };
    const { total, a6Qty, a4Qty, a3Qty, freebie } = this.totals();
    const itemsList = items
      .map((i, idx) => {
        const parts = String(i.mergeKey || "").split("_");
        const code = i.code || (parts[0] === "poster" ? parts[1] : "");
        const size = i.size || (parts[0] === "poster" ? parts[2] : "");
        const tag = code || size ? ` (${[code, size].filter(Boolean).join(" ")})` : "";
        const packSlots = Array.isArray(i.placements) && i.placements.length
          ? ` [${i.placements.map((p) => `#${p.slotId}:${p.code}(${p.size})`).join(", ")}]`
          : "";
        return `${idx + 1}. ${i.title}${tag} x${i.qty} - Rs.${i.lineTotal}${packSlots}${i.driveFolderUrl ? ` [Photos: ${i.driveFolderUrl}]` : ""}`;
      })
      .join("\n");

    if (PNP_BAG_API.ORDER_API_URL.startsWith("http")) {
      fetch(PNP_BAG_API.ORDER_API_URL, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          type: "unified_bag_order",
          buyerName: name,
          hostelRoom: hostel,
          phone,
          note: notes,
          itemsList: `${itemsList}\nFREEBIE: ${freebie}`,
          a6Qty,
          a4Qty,
          a3Qty,
          totalInr: total,
        }),
      }).catch((err) => {
        console.warn("Order API logging failed:", err);
      });
    }

    const msg = [
      `*ORDER - ${PNP_BAG_API.BRAND_NAME.toUpperCase()}*`,
      `Name: ${name}`,
      `Hostel: ${hostel}`,
      `Phone: ${phone}`,
      notes ? `Notes: ${notes}` : "",
      itemsList,
      `*Total: Rs.${total}*`,
      `Freebie: ${freebie}`,
    ].filter(Boolean).join("\n");

    window.open(`https://wa.me/${PNP_BAG_API.WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    return { ok: true };
  },
};

window.addEventListener("storage", (e) => {
  if (e.key === PNP_BAG_KEY) {
    window.dispatchEvent(new CustomEvent("pnp:bag-updated", { detail: window.PnpBag.read() }));
  }
});
