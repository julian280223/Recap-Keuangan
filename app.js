const SUPABASE_URL = "https://kxpphlljqvtrawbhimjs.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_9y5XtF3iFlKjJHYNwCE-Ew_NVbn9bEI";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIES = {
  expense: [
    "Makan & Minum",
    "Transportasi",
    "Belanja Harian",
    "Hiburan",
    "Tagihan",
    "Lainnya",
  ],
  income: ["Gaji", "Freelance", "Bonus", "Lainnya"],
};

const RING_COLORS = [
  "ring-blue",
  "ring-purple",
  "ring-orange",
  "ring-cyan",
  "ring-pink",
  "ring-yellow",
  "ring-green",
];

let currentUser = null;
let transactions = [];
let savings = [];
let savingTargets = {};
let wishlists = [];
let periodMode = "monthly";

// DOM Elements
const loginSection = document.getElementById("login-section");
const appSection = document.getElementById("app-section");
const choiceModal = document.getElementById("choice-modal");
const userGreeting = document.getElementById("user-greeting");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");

const txTypeSelect = document.getElementById("tx-type");
const txCategorySelect = document.getElementById("tx-category");
const txDateInput = document.getElementById("tx-date");
const svDateInput = document.getElementById("sv-date");
const filterMonthInput = document.getElementById("filter-month");
const filterYearSelect = document.getElementById("filter-year");

// Helpers
function formatRp(num) {
  return "Rp " + Math.round(Number(num) || 0).toLocaleString("id-ID");
}

function parseAmount(raw) {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

function attachCommaFormatter(inputEl) {
  if (!inputEl) return;
  inputEl.addEventListener("input", () => {
    const digits = inputEl.value.replace(/[^0-9]/g, "");
    inputEl.value = digits ? Number(digits).toLocaleString("en-US") : "";
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSafeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : "";
  } catch {
    return "";
  }
}

function getDisplayName(user) {
  return (
    user?.user_metadata?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email ||
    "Bro"
  );
}

function updateCategoryOptions() {
  const list = CATEGORIES[txTypeSelect.value] || [];
  txCategorySelect.innerHTML = list
    .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`)
    .join("");
}

function initDates() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;

  txDateInput.value = todayStr;
  svDateInput.value = todayStr;
  filterMonthInput.value = `${yyyy}-${mm}`;

  let yearsHtml = "";
  for (let y = yyyy + 1; y >= yyyy - 4; y--) {
    yearsHtml += `<option value="${y}" ${y === yyyy ? "selected" : ""}>${y}</option>`;
  }
  filterYearSelect.innerHTML = yearsHtml;
}

function switchView(viewId) {
  document.querySelectorAll(".view-section").forEach((el) => {
    el.classList.toggle("hidden", el.id !== viewId);
  });
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewId);
  });
}

// Auth Handling
async function showApp(user, showModal = false) {
  currentUser = user;
  userGreeting.textContent = `Halo, ${getDisplayName(user)}`;
  loginSection.classList.add("hidden");
  appSection.classList.remove("hidden");
  if (showModal) {
    choiceModal.classList.remove("hidden");
  }
  await loadAllData();
}

function showLogin() {
  currentUser = null;
  appSection.classList.add("hidden");
  choiceModal.classList.add("hidden");
  loginSection.classList.remove("hidden");
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    loginError.textContent = "Login gagal: " + error.message;
    return;
  }

  loginForm.reset();
  await showApp(data.user, true);
});

logoutBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  showLogin();
});

// Modal & Tabs
document.querySelectorAll("#choice-modal [data-choice]").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchView(btn.dataset.choice);
    choiceModal.classList.add("hidden");
  });
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

// Period Toggle
document.querySelectorAll(".period-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    periodMode = btn.dataset.mode;
    document.querySelectorAll(".period-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    filterMonthInput.classList.toggle("hidden", periodMode !== "monthly");
    filterYearSelect.classList.toggle("hidden", periodMode !== "yearly");
    renderTransactions();
  });
});

filterMonthInput.addEventListener("change", renderTransactions);
filterYearSelect.addEventListener("change", renderTransactions);
txTypeSelect.addEventListener("change", updateCategoryOptions);

// Load All Data
async function loadAllData() {
  if (!currentUser) return;

  const [txRes, svRes, tgRes, wlRes] = await Promise.all([
    supabaseClient
      .from("transactions")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabaseClient
      .from("savings")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabaseClient.from("saving_targets").select("*"),
    supabaseClient
      .from("wishlists")
      .select("*")
      .order("purchased", { ascending: true })
      .order("created_at", { ascending: false }),
  ]);

  transactions = txRes.data || [];
  savings = svRes.data || [];
  savingTargets = {};
  (tgRes.data || []).forEach((t) => {
    savingTargets[t.name.trim().toUpperCase()] = Number(t.target_amount) || 0;
  });
  wishlists = wlRes.data || [];

  renderTransactions();
  renderSavings();
  renderWishlists();
}

// ==========================================
// TRANSAKSI
// ==========================================
function renderTransactions() {
  const filtered = transactions.filter((tx) => {
    if (!tx.date) return false;
    if (periodMode === "monthly") {
      return tx.date.startsWith(filterMonthInput.value);
    }
    return tx.date.startsWith(filterYearSelect.value);
  });

  let totalIncome = 0;
  let totalExpense = 0;
  filtered.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") totalIncome += amt;
    else totalExpense += amt;
  });

  const balance = totalIncome - totalExpense;
  const maxBase = Math.max(totalIncome, totalExpense, 1);

  document.getElementById("total-income").textContent = formatRp(totalIncome);
  document.getElementById("total-expense").textContent = formatRp(totalExpense);
  document.getElementById("total-balance").textContent = formatRp(balance);

  const incPct = totalIncome > 0 ? Math.min(100, (totalIncome / maxBase) * 100) : 0;
  const expPct = totalExpense > 0 ? Math.min(100, (totalExpense / maxBase) * 100) : 0;
  const balPct = totalIncome > 0 ? Math.max(0, Math.min(100, (balance / totalIncome) * 100)) : 0;

  document.getElementById("ring-income").style.setProperty("--pct", incPct);
  document.getElementById("ring-expense").style.setProperty("--pct", expPct);
  document.getElementById("ring-balance").style.setProperty("--pct", balPct);

  const listEl = document.getElementById("tx-list");
  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="empty-state">Belum ada transaksi pada periode ini.</p>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((tx) => {
      const isInc = tx.type === "income";
      return `
        <div class="list-item">
          <div class="item-main">
            <span class="item-title">${escapeHtml(tx.name)}</span>
            <span class="item-meta">${escapeHtml(tx.category)} • ${escapeHtml(tx.date)}</span>
          </div>
          <div class="item-right">
            <span class="item-amount ${isInc ? "amount-income" : "amount-expense"}">
              ${isInc ? "+" : "-"}${formatRp(tx.amount)}
            </span>
            <button class="btn-small btn-delete" onclick="deleteTransaction('${tx.id}')">Hapus</button>
          </div>
        </div>
      `;
    })
    .join("");
}

document.getElementById("tx-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const amount = parseAmount(document.getElementById("tx-amount").value);
  if (amount <= 0) return alert("Nominal harus lebih dari 0.");

  const { error } = await supabaseClient.from("transactions").insert([
    {
      user_id: currentUser.id,
      type: txTypeSelect.value,
      date: txDateInput.value,
      name: document.getElementById("tx-name").value.trim(),
      category: txCategorySelect.value,
      amount,
    },
  ]);

  if (error) return alert("Gagal simpan transaksi: " + error.message);

  document.getElementById("tx-name").value = "";
  document.getElementById("tx-amount").value = "";
  await loadAllData();
});

window.deleteTransaction = async function (id) {
  if (!confirm("Hapus transaksi ini?")) return;
  const { error } = await supabaseClient.from("transactions").delete().eq("id", id);
  if (error) return alert("Gagal hapus: " + error.message);
  await loadAllData();
};

// ==========================================
// TABUNGAN
// ==========================================
function renderSavings() {
  const grouped = {};
  savings.forEach((sv) => {
    const key = sv.name.trim().toUpperCase();
    grouped[key] = (grouped[key] || 0) + (Number(sv.amount) || 0);
  });

  const keys = Object.keys(grouped);
  const ringsEl = document.getElementById("saving-rings");

  if (keys.length === 0) {
    ringsEl.innerHTML = `<p class="empty-state">Belum ada tabungan. Tambah setoran pertama lo di bawah!</p>`;
  } else {
    ringsEl.innerHTML = keys
      .map((key, idx) => {
        const total = grouped[key];
        const target = savingTargets[key] || 0;
        const pct = target > 0 ? Math.min(100, Math.round((total / target) * 100)) : 100;
        const colorClass = RING_COLORS[idx % RING_COLORS.length];
        const safeKeyAttr = escapeHtml(key).replace(/'/g, "\\'");

        return `
          <div class="ring-item">
            <div class="progress-ring ${colorClass}" style="--pct: ${pct}">
              <div class="ring-inner">
                <span class="ring-pct">${target > 0 ? pct + "%" : "✓"}</span>
                <span class="ring-value">${formatRp(total)}</span>
              </div>
            </div>
            <div class="ring-title">${escapeHtml(key)}</div>
            <div class="ring-sub">
              ${target > 0 ? `Target: ${formatRp(target)}` : "Belum ada target"}
            </div>
            <button class="btn-small btn-target" onclick="setSavingTarget('${safeKeyAttr}')">
              ${target > 0 ? "Ubah Target" : "Set Target"}
            </button>
          </div>
        `;
      })
      .join("");
  }

  const listEl = document.getElementById("saving-list");
  if (savings.length === 0) {
    listEl.innerHTML = `<p class="empty-state">Belum ada riwayat setoran tabungan.</p>`;
    return;
  }

  listEl.innerHTML = savings
    .map(
      (sv) => `
      <div class="list-item">
        <div class="item-main">
          <span class="item-title">${escapeHtml(sv.name.toUpperCase())}</span>
          <span class="item-meta">${escapeHtml(sv.date)}</span>
        </div>
        <div class="item-right">
          <span class="item-amount amount-saving">+${formatRp(sv.amount)}</span>
          <button class="btn-small btn-delete" onclick="deleteSaving('${sv.id}')">Hapus</button>
        </div>
      </div>
    `
    )
    .join("");
}

document.getElementById("saving-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const amount = parseAmount(document.getElementById("sv-amount").value);
  if (amount <= 0) return alert("Nominal harus lebih dari 0.");

  const { error } = await supabaseClient.from("savings").insert([
    {
      user_id: currentUser.id,
      date: svDateInput.value,
      name: document.getElementById("sv-name").value.trim().toUpperCase(),
      amount,
    },
  ]);

  if (error) return alert("Gagal simpan tabungan: " + error.message);

  document.getElementById("sv-name").value = "";
  document.getElementById("sv-amount").value = "";
  await loadAllData();
});

window.setSavingTarget = async function (nameKey) {
  const current = savingTargets[nameKey] || "";
  const input = window.prompt(
    `Masukkan target nominal untuk "${nameKey}" (contoh: 5000000):`,
    current ? String(current) : ""
  );
  if (input === null) return;
  const targetAmount = parseAmount(input);
  if (targetAmount <= 0) return alert("Target harus lebih dari 0.");

  const { error } = await supabaseClient.from("saving_targets").upsert(
    {
      user_id: currentUser.id,
      name: nameKey,
      target_amount: targetAmount,
    },
    { onConflict: "user_id,name" }
  );

  if (error) return alert("Gagal simpan target: " + error.message);
  await loadAllData();
};

window.deleteSaving = async function (id) {
  if (!confirm("Hapus riwayat tabungan ini?")) return;
  const { error } = await supabaseClient.from("savings").delete().eq("id", id);
  if (error) return alert("Gagal hapus: " + error.message);
  await loadAllData();
};

// ==========================================
// WISHLIST (Ring Total + Ring Per Kategori + Uang Sudah Dibayar)
// ==========================================
const PRIORITY_ORDER = { Penting: 1, Sedang: 2, Nanti: 3 };

function renderWishlists() {
  const ringsEl = document.getElementById("wishlist-rings");

  // Hitung Total Keseluruhan & Per Kategori
  let totalEst = 0;
  let totalPaid = 0;
  const catMap = {};

  wishlists.forEach((wl) => {
    const est = Number(wl.estimated_price) || 0;
    const paid = Number(wl.paid_amount) || 0;
    const effectivePaid = wl.purchased ? Math.max(paid, est) : Math.min(paid, est);
    const cat = (wl.category || "Lainnya").trim();

    totalEst += est;
    totalPaid += effectivePaid;

    if (!catMap[cat]) {
      catMap[cat] = { est: 0, paid: 0, count: 0 };
    }
    catMap[cat].est += est;
    catMap[cat].paid += effectivePaid;
    catMap[cat].count += 1;
  });

  if (wishlists.length === 0) {
    ringsEl.innerHTML = `<p class="empty-state">Belum ada wishlist. Tambah barang incaran lo di bawah!</p>`;
  } else {
    const totalPct = totalEst > 0 ? Math.min(100, Math.round((totalPaid / totalEst) * 100)) : 0;
    const totalRemain = Math.max(0, totalEst - totalPaid);

    const totalRingHtml = `
      <div class="ring-item">
        <div class="progress-ring ring-green" style="--pct: ${totalPct}">
          <div class="ring-inner">
            <span class="ring-pct">${totalPct}%</span>
            <span class="ring-label">Total Terbayar</span>
          </div>
        </div>
        <div class="ring-title">TOTAL WISHLIST</div>
        <div class="ring-sub">
          <span class="ring-sub-strong">${formatRp(totalPaid)}</span> / ${formatRp(totalEst)}<br />
          ${totalRemain > 0 ? `Kurang ${formatRp(totalRemain)}` : "Semua sudah lunas!"}
        </div>
      </div>
    `;

    const catKeys = Object.keys(catMap).sort();
    const catRingsHtml = catKeys
      .map((cat, idx) => {
        const info = catMap[cat];
        const pct = info.est > 0 ? Math.min(100, Math.round((info.paid / info.est) * 100)) : 0;
        const remain = Math.max(0, info.est - info.paid);
        const colorClass = RING_COLORS[idx % RING_COLORS.length];

        return `
          <div class="ring-item">
            <div class="progress-ring ${colorClass}" style="--pct: ${pct}">
              <div class="ring-inner">
                <span class="ring-pct">${pct}%</span>
                <span class="ring-label">${info.count} item</span>
              </div>
            </div>
            <div class="ring-title">${escapeHtml(cat)}</div>
            <div class="ring-sub">
              <span class="ring-sub-strong">${formatRp(info.paid)}</span> / ${formatRp(info.est)}<br />
              ${remain > 0 ? `Kurang ${formatRp(remain)}` : "Lunas!"}
            </div>
          </div>
        `;
      })
      .join("");

    ringsEl.innerHTML = totalRingHtml + catRingsHtml;
  }

  // Sortir list: belum kebeli dulu, lalu prioritas
  const sorted = [...wishlists].sort((a, b) => {
    if (a.purchased !== b.purchased) return a.purchased ? 1 : -1;
    const pA = PRIORITY_ORDER[a.priority] || 99;
    const pB = PRIORITY_ORDER[b.priority] || 99;
    return pA - pB;
  });

  const listEl = document.getElementById("wishlist-list");
  if (sorted.length === 0) {
    listEl.innerHTML = `<p class="empty-state">Belum ada daftar wishlist.</p>`;
    return;
  }

  listEl.innerHTML = sorted
    .map((wl) => {
      const est = Number(wl.estimated_price) || 0;
      const rawPaid = Number(wl.paid_amount) || 0;
      const paid = wl.purchased ? Math.max(rawPaid, est) : rawPaid;
      const pct = est > 0 ? Math.min(100, Math.round((paid / est) * 100)) : 0;
      const badgeClass =
        wl.priority === "Penting"
          ? "badge-high"
          : wl.priority === "Sedang"
          ? "badge-mid"
          : "badge-low";
      const safeUrl = getSafeUrl(wl.url);

      return `
        <div class="list-item ${wl.purchased ? "purchased" : ""}">
          <div class="item-main">
            <div class="item-title-row">
              <span class="item-title">${escapeHtml(wl.name)}</span>
              <span class="badge badge-cat">${escapeHtml(wl.category || "Lainnya")}</span>
              <span class="badge ${badgeClass}">${escapeHtml(wl.priority)}</span>
            </div>
            <span class="item-meta">
              Terbayar: ${formatRp(paid)} / ${formatRp(est)} (${pct}%)
            </span>
            <div class="wl-mini-progress">
              <div class="wl-mini-fill" style="width: ${pct}%"></div>
            </div>
          </div>
          <div class="item-right">
            ${
              safeUrl
                ? `<a class="btn-small" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Link</a>`
                : ""
            }
            ${
              !wl.purchased
                ? `<button class="btn-small btn-pay" onclick="addWishlistPayment('${wl.id}')">+ Cicil</button>`
                : ""
            }
            <button class="btn-small btn-check" onclick="toggleWishlistPurchased('${wl.id}', ${wl.purchased})">
              ${wl.purchased ? "Batal" : "Kebeli"}
            </button>
            <button class="btn-small btn-delete" onclick="deleteWishlist('${wl.id}')">Hapus</button>
          </div>
        </div>
      `;
    })
    .join("");
}

document.getElementById("wishlist-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const estPrice = parseAmount(document.getElementById("wl-price").value);
  const paidAmount = parseAmount(document.getElementById("wl-paid").value);
  if (estPrice <= 0) return alert("Estimasi harga harus lebih dari 0.");

  const { error } = await supabaseClient.from("wishlists").insert([
    {
      user_id: currentUser.id,
      name: document.getElementById("wl-name").value.trim().toUpperCase(),
      category: document.getElementById("wl-category").value,
      estimated_price: estPrice,
      paid_amount: paidAmount,
      priority: document.getElementById("wl-priority").value,
      url: document.getElementById("wl-url").value.trim() || null,
      purchased: paidAmount >= estPrice,
    },
  ]);

  if (error) return alert("Gagal simpan wishlist: " + error.message);

  document.getElementById("wishlist-form").reset();
  await loadAllData();
});

window.addWishlistPayment = async function (id) {
  const item = wishlists.find((w) => String(w.id) === String(id));
  if (!item) return;

  const est = Number(item.estimated_price) || 0;
  const currentPaid = Number(item.paid_amount) || 0;
  const sisa = Math.max(0, est - currentPaid);

  const input = window.prompt(
    `Tambah pembayaran untuk "${item.name}"\n` +
      `Sudah dibayar: ${formatRp(currentPaid)} / ${formatRp(est)}\n` +
      `Kurang: ${formatRp(sisa)}\n\n` +
      `Masukkan nominal tambahan yang mau dibayar (contoh: 500000):`,
    ""
  );
  if (input === null) return;

  const addAmount = parseAmount(input);
  if (addAmount <= 0) return alert("Nominal tambahan harus lebih dari 0.");

  const newPaid = currentPaid + addAmount;
  const isNowDone = newPaid >= est;

  const { error } = await supabaseClient
    .from("wishlists")
    .update({
      paid_amount: newPaid,
      purchased: isNowDone,
    })
    .eq("id", id);

  if (error) return alert("Gagal update pembayaran: " + error.message);
  await loadAllData();
};

window.toggleWishlistPurchased = async function (id, currentStatus) {
  const item = wishlists.find((w) => String(w.id) === String(id));
  if (!item) return;

  const est = Number(item.estimated_price) || 0;
  const currentPaid = Number(item.paid_amount) || 0;
  const nextStatus = !currentStatus;
  const nextPaid = nextStatus && currentPaid < est ? est : currentPaid;

  const { error } = await supabaseClient
    .from("wishlists")
    .update({
      purchased: nextStatus,
      paid_amount: nextPaid,
    })
    .eq("id", id);

  if (error) return alert("Gagal update status: " + error.message);
  await loadAllData();
};

window.deleteWishlist = async function (id) {
  if (!confirm("Hapus barang ini dari wishlist?")) return;
  const { error } = await supabaseClient.from("wishlists").delete().eq("id", id);
  if (error) return alert("Gagal hapus: " + error.message);
  await loadAllData();
};

// INIT
updateCategoryOptions();
initDates();
attachCommaFormatter(document.getElementById("tx-amount"));
attachCommaFormatter(document.getElementById("sv-amount"));
attachCommaFormatter(document.getElementById("wl-price"));
attachCommaFormatter(document.getElementById("wl-paid"));

(async () => {
  const { data } = await supabaseClient.auth.getSession();
  if (data?.session?.user) {
    await showApp(data.session.user, true);
  } else {
    showLogin();
  }
})();
