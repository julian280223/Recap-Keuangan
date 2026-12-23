const SUPABASE_URL = 'https://kxpphlljqvtrawbhimjs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9y5XtF3iFlKjJHYNwCE-Ew_NVbn9bEI';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIES = {
  expense: [
    'Makan & Minum',
    'Transportasi',
    'Belanja Harian',
    'Hiburan',
    'Tagihan',
    'Lainnya'
  ],
  income: [
    'Gaji',
    'Freelance',
    'Bonus',
    'Lainnya'
  ]
};

const SAVING_COLORS = [
  { color: '#73bf69', glow: 'rgba(115, 191, 105, 0.3)' },
  { color: '#5794f2', glow: 'rgba(87, 148, 242, 0.3)' },
  { color: '#ff9830', glow: 'rgba(255, 152, 48, 0.3)' },
  { color: '#b877d9', glow: 'rgba(184, 119, 217, 0.3)' },
  { color: '#fade2a', glow: 'rgba(250, 222, 42, 0.28)' },
  { color: '#f2495c', glow: 'rgba(242, 73, 92, 0.3)' }
];

function getTodayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(num);
}

function bindCommaFormat(inputEl) {
  inputEl.addEventListener('input', () => {
    const digits = inputEl.value.replace(/\D/g, '');
    inputEl.value = digits
      ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      : '';
  });
}

function getSafeUrl(raw) {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.href
      : '';
  } catch {
    return '';
  }
}

// Elemen Auth & Modal
const authSection = document.getElementById('auth-section');
const choiceModal = document.getElementById('choice-modal');
const pickDaily = document.getElementById('pick-daily');
const pickSavings = document.getElementById('pick-savings');
const pickWishlist = document.getElementById('pick-wishlist');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const btnLogin = document.getElementById('btn-login');
const authError = document.getElementById('auth-error');
const btnLogout = document.getElementById('btn-logout');
const userEmailEl = document.getElementById('user-email');

// Elemen Navigasi
const navDaily = document.getElementById('nav-daily');
const navSavings = document.getElementById('nav-savings');
const navWishlist = document.getElementById('nav-wishlist');
const dailyView = document.getElementById('daily-view');
const savingsView = document.getElementById('savings-view');
const wishlistView = document.getElementById('wishlist-view');

// Elemen Transaksi
const form = document.getElementById('tx-form');
const typeInput = document.getElementById('tx-type');
const dateInput = document.getElementById('tx-date');
const nameInput = document.getElementById('tx-name');
const categoryInput = document.getElementById('tx-category');
const amountInput = document.getElementById('tx-amount');
const btnSave = document.getElementById('btn-save');
const appStatus = document.getElementById('app-status');

const recapTitle = document.getElementById('recap-title');
const btnModeMonth = document.getElementById('btn-mode-month');
const btnModeYear = document.getElementById('btn-mode-year');
const filterMonth = document.getElementById('filter-month');
const filterYear = document.getElementById('filter-year');
const filterDate = document.getElementById('filter-date');

const monthIncomeEl = document.getElementById('month-income');
const monthExpenseEl = document.getElementById('month-expense');
const monthBalanceEl = document.getElementById('month-balance');
const breakdownEl = document.getElementById('category-breakdown');

const dailySummaryEl = document.getElementById('daily-summary');
const txListEl = document.getElementById('tx-list');

// Elemen Tabungan
const savForm = document.getElementById('sav-form');
const savDateInput = document.getElementById('sav-date');
const savAmountInput = document.getElementById('sav-amount');
const savNameInput = document.getElementById('sav-name');
const btnSavSave = document.getElementById('btn-sav-save');
const savStatus = document.getElementById('sav-status');
const savTotalEl = document.getElementById('savings-total');
const savRingsEl = document.getElementById('savings-rings');
const savListEl = document.getElementById('sav-list');

// Elemen Wishlist
const wishForm = document.getElementById('wish-form');
const wishNameInput = document.getElementById('wish-name');
const wishPriceInput = document.getElementById('wish-price');
const wishPriorityInput = document.getElementById('wish-priority');
const wishUrlInput = document.getElementById('wish-url');
const btnWishSave = document.getElementById('btn-wish-save');
const wishStatus = document.getElementById('wish-status');
const wishTotalEl = document.getElementById('wish-total');
const wishCountEl = document.getElementById('wish-count');
const wishListEl = document.getElementById('wish-list');

let currentUserId = null;
let transactions = [];
let savings = [];
let savingTargets = {};
let wishlists = [];
let recapMode = 'month';

function switchView(view) {
  dailyView.classList.toggle('hidden', view !== 'daily');
  savingsView.classList.toggle('hidden', view !== 'savings');
  wishlistView.classList.toggle('hidden', view !== 'wishlist');

  navDaily.classList.toggle('active', view === 'daily');
  navSavings.classList.toggle('active', view === 'savings');
  navWishlist.classList.toggle('active', view === 'wishlist');
}

function populateCategories() {
  const type = typeInput.value;
  categoryInput.innerHTML = '';
  CATEGORIES[type].forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    categoryInput.appendChild(opt);
  });
}

function renderMonthly() {
  const period = recapMode === 'year'
    ? String(filterYear.value)
    : filterMonth.value;
  const filtered = transactions.filter((t) => t.date.startsWith(period));

  let income = 0;
  let expense = 0;
  const catTotals = {};

  filtered.forEach((t) => {
    const amt = Number(t.amount);
    if (t.type === 'income') {
      income += amt;
    } else {
      expense += amt;
      catTotals[t.category] = (catTotals[t.category] || 0) + amt;
    }
  });

  const balance = income - expense;
  monthIncomeEl.textContent = formatRupiah(income);
  monthExpenseEl.textContent = formatRupiah(expense);
  monthBalanceEl.textContent = formatRupiah(balance);

  const incomePct = income > 0 ? 100 : 0;
  const expensePct = income > 0
    ? Math.min(100, Math.round((expense / income) * 100))
    : (expense > 0 ? 100 : 0);
  const balancePct = income > 0
    ? Math.max(0, Math.min(100, Math.round((balance / income) * 100)))
    : 0;

  document.getElementById('ring-income').style.setProperty('--pct', incomePct);
  document.getElementById('pct-income').textContent = `${incomePct}%`;

  document.getElementById('ring-expense').style.setProperty('--pct', expensePct);
  document.getElementById('pct-expense').textContent = `${expensePct}%`;

  document.getElementById('ring-balance').style.setProperty('--pct', balancePct);
  document.getElementById('pct-balance').textContent = `${balancePct}%`;

  breakdownEl.innerHTML = '';
  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  entries.forEach(([cat, total]) => {
    const row = document.createElement('div');
    row.className = 'breakdown-row';
    const label = document.createElement('span');
    label.textContent = cat;
    const val = document.createElement('strong');
    val.textContent = formatRupiah(total);
    row.append(label, val);
    breakdownEl.appendChild(row);
  });
}

function renderDaily() {
  const date = filterDate.value;
  const filtered = transactions.filter((t) => t.date === date);

  let dayIncome = 0;
  let dayExpense = 0;
  filtered.forEach((t) => {
    const amt = Number(t.amount);
    if (t.type === 'income') dayIncome += amt;
    else dayExpense += amt;
  });

  dailySummaryEl.textContent = `Masuk: ${formatRupiah(dayIncome)} · Keluar: ${formatRupiah(dayExpense)}`;
  txListEl.innerHTML = '';

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada catatan di tanggal ini.';
    txListEl.appendChild(empty);
    return;
  }

  filtered.forEach((t) => {
    const li = document.createElement('li');
    li.className = 'tx-item';

    const info = document.createElement('div');
    info.className = 'tx-info';
    const title = document.createElement('strong');
    title.textContent = t.name;
    const meta = document.createElement('small');
    meta.textContent = `${t.category} · ${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}`;
    info.append(title, meta);

    const right = document.createElement('div');
    right.className = 'tx-right';
    const amount = document.createElement('span');
    amount.className = `tx-amount ${t.type}`;
    amount.textContent = `${t.type === 'income' ? '+' : '-'}${formatRupiah(Number(t.amount))}`;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-del';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => deleteTransaction(t.id));

    right.append(amount, delBtn);
    li.append(info, right);
    txListEl.appendChild(li);
  });
}

async function promptSetTarget(label) {
  const current = savingTargets[label] || '';
  const input = window.prompt(
    `Masukkan target nominal untuk "${label}" (Rp):`,
    current ? String(current) : ''
  );
  if (input === null) return;

  const targetNum = Number(input.replace(/\D/g, ''));
  if (!targetNum || targetNum <= 0) {
    savStatus.textContent = 'Target harus lebih dari 0.';
    setTimeout(() => { savStatus.textContent = ''; }, 2000);
    return;
  }

  const { error } = await db
    .from('saving_targets')
    .upsert(
      { user_id: currentUserId, name: label, target_amount: targetNum },
      { onConflict: 'user_id,name' }
    );

  if (error) {
    savStatus.textContent = 'Gagal menyimpan target: ' + error.message;
    return;
  }

  savingTargets[label] = targetNum;
  savStatus.textContent = `Target ${label} diset ke ${formatRupiah(targetNum)}!`;
  renderSavings();
  setTimeout(() => { savStatus.textContent = ''; }, 2000);
}

function renderSavings() {
  const total = savings.reduce((sum, s) => sum + Number(s.amount), 0);
  savTotalEl.textContent = formatRupiah(total);

  const grouped = {};
  savings.forEach((s) => {
    const label = s.name.trim().toUpperCase();
    grouped[label] = (grouped[label] || 0) + Number(s.amount);
  });

  savRingsEl.innerHTML = '';
  Object.entries(grouped)
    .sort((a, b) => b[1] - a[1])
    .forEach(([label, amt], idx) => {
      const target = savingTargets[label] || 0;
      const pct = target > 0
        ? Math.min(100, Math.round((amt / target) * 100))
        : (total > 0 ? Math.round((amt / total) * 100) : 0);
      const palette = SAVING_COLORS[idx % SAVING_COLORS.length];

      const item = document.createElement('div');
      item.className = 'sav-ring-item';

      const ring = document.createElement('div');
      ring.className = 'ring';
      ring.style.setProperty('--pct', pct);
      ring.style.setProperty('--ring-color', palette.color);
      ring.style.setProperty('--ring-glow', palette.glow);

      const pctSpan = document.createElement('span');
      pctSpan.className = 'ring-pct';
      pctSpan.textContent = `${pct}%`;
      ring.appendChild(pctSpan);

      const nameEl = document.createElement('span');
      nameEl.className = 'sav-ring-name';
      nameEl.textContent = label;

      const amtEl = document.createElement('strong');
      amtEl.className = 'sav-ring-amt';
      amtEl.style.color = palette.color;
      amtEl.textContent = formatRupiah(amt);

      const targetInfo = document.createElement('span');
      targetInfo.className = 'sav-ring-target';
      targetInfo.textContent = target > 0
        ? `Target: ${formatRupiah(target)}`
        : 'Belum ada target';

      const targetBtn = document.createElement('button');
      targetBtn.type = 'button';
      targetBtn.className = 'btn-target';
      targetBtn.textContent = target > 0 ? 'Ubah Target' : 'Set Target';
      targetBtn.addEventListener('click', () => promptSetTarget(label));

      item.append(ring, nameEl, amtEl, targetInfo, targetBtn);
      savRingsEl.appendChild(item);
    });

  savListEl.innerHTML = '';

  if (savings.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada catatan tabungan.';
    savListEl.appendChild(empty);
    return;
  }

  savings.forEach((s) => {
    const li = document.createElement('li');
    li.className = 'tx-item';

    const info = document.createElement('div');
    info.className = 'tx-info';
    const title = document.createElement('strong');
    title.textContent = s.name;
    const meta = document.createElement('small');
    meta.textContent = s.date;
    info.append(title, meta);

    const right = document.createElement('div');
    right.className = 'tx-right';
    const amount = document.createElement('span');
    amount.className = 'tx-amount income';
    amount.textContent = `+${formatRupiah(Number(s.amount))}`;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-del';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => deleteSaving(s.id));

    right.append(amount, delBtn);
    li.append(info, right);
    savListEl.appendChild(li);
  });
}

function renderWishlists() {
  const pending = wishlists.filter((w) => !w.purchased);
  const totalEst = pending.reduce((sum, w) => sum + Number(w.estimated_price), 0);
  wishTotalEl.textContent = formatRupiah(totalEst);
  wishCountEl.textContent = `${pending.length} barang belum kebeli`;

  wishListEl.innerHTML = '';

  if (wishlists.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada barang di wishlist.';
    wishListEl.appendChild(empty);
    return;
  }

  const order = { Penting: 0, Sedang: 1, Nanti: 2 };
  const sorted = [...wishlists].sort((a, b) => {
    if (a.purchased !== b.purchased) return a.purchased ? 1 : -1;
    return (order[a.priority] ?? 9) - (order[b.priority] ?? 9);
  });

  sorted.forEach((w) => {
    const li = document.createElement('li');
    li.className = 'tx-item wish-item' + (w.purchased ? ' is-done' : '');

    const info = document.createElement('div');
    info.className = 'tx-info';

    const title = document.createElement('strong');
    title.textContent = w.name;
    const badge = document.createElement('span');
    const prioKey = (w.priority || 'Sedang').toLowerCase();
    badge.className = `prio-badge prio-${prioKey}`;
    badge.textContent = w.priority;
    title.appendChild(badge);

    const meta = document.createElement('small');
    meta.textContent = `${formatRupiah(Number(w.estimated_price))}${w.purchased ? ' · Sudah kebeli' : ''}`;
    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'wish-actions';

    const safeHref = getSafeUrl(w.url);
    if (safeHref) {
      const link = document.createElement('a');
      link.className = 'wish-link';
      link.href = safeHref;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Buka Link';
      actions.appendChild(link);
    }

    const checkBtn = document.createElement('button');
    checkBtn.className = 'btn-check';
    checkBtn.textContent = w.purchased ? 'Batal' : 'Kebeli';
    checkBtn.addEventListener('click', () => toggleWishlistPurchased(w.id, !w.purchased));

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-del';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => deleteWishlist(w.id));

    actions.append(checkBtn, delBtn);
    li.append(info, actions);
    wishListEl.appendChild(li);
  });
}

async function fetchTransactions() {
  const { data, error } = await db
    .from('transactions')
    .select('*')
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    appStatus.textContent = 'Gagal memuat data: ' + error.message;
    return;
  }
  transactions = data || [];
  renderMonthly();
  renderDaily();
}

async function fetchSavings() {
  const [savRes, tgtRes] = await Promise.all([
    db.from('savings')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    db.from('saving_targets').select('*')
  ]);

  if (savRes.error) {
    savStatus.textContent = 'Gagal memuat tabungan: ' + savRes.error.message;
    return;
  }
  savings = savRes.data || [];

  savingTargets = {};
  if (!tgtRes.error && tgtRes.data) {
    tgtRes.data.forEach((row) => {
      savingTargets[row.name.trim().toUpperCase()] = Number(row.target_amount);
    });
  }

  renderSavings();
}

async function fetchWishlists() {
  const { data, error } = await db
    .from('wishlists')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    wishStatus.textContent = 'Gagal memuat wishlist: ' + error.message;
    return;
  }
  wishlists = data || [];
  renderWishlists();
}

async function deleteTransaction(id) {
  const { error } = await db.from('transactions').delete().eq('id', id);
  if (error) {
    appStatus.textContent = 'Gagal menghapus: ' + error.message;
    return;
  }
  transactions = transactions.filter((item) => item.id !== id);
  renderMonthly();
  renderDaily();
}

async function deleteSaving(id) {
  const { error } = await db.from('savings').delete().eq('id', id);
  if (error) {
    savStatus.textContent = 'Gagal menghapus: ' + error.message;
    return;
  }
  savings = savings.filter((item) => item.id !== id);
  renderSavings();
}

async function toggleWishlistPurchased(id, nextState) {
  const { error } = await db
    .from('wishlists')
    .update({ purchased: nextState })
    .eq('id', id);

  if (error) {
    wishStatus.textContent = 'Gagal mengubah status: ' + error.message;
    return;
  }
  const target = wishlists.find((w) => w.id === id);
  if (target) target.purchased = nextState;
  renderWishlists();
}

async function deleteWishlist(id) {
  const { error } = await db.from('wishlists').delete().eq('id', id);
  if (error) {
    wishStatus.textContent = 'Gagal menghapus: ' + error.message;
    return;
  }
  wishlists = wishlists.filter((w) => w.id !== id);
  renderWishlists();
}

function showApp(user, showPopup = false) {
  currentUserId = user.id;
  authSection.classList.add('hidden');
  appSection.classList.remove('hidden');
  const displayName = user.user_metadata?.display_name || user.email;
  userEmailEl.textContent = `Halo, ${displayName}`;

  if (showPopup) {
    choiceModal.classList.remove('hidden');
  } else {
    choiceModal.classList.add('hidden');
  }

  fetchTransactions();
  fetchSavings();
  fetchWishlists();
}

function showAuth() {
  currentUserId = null;
  appSection.classList.add('hidden');
  choiceModal.classList.add('hidden');
  authSection.classList.remove('hidden');
  transactions = [];
  savings = [];
  savingTargets = {};
  wishlists = [];
}

// Event Login, Logout & Modal
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';
  btnLogin.disabled = true;
  btnLogin.textContent = 'Masuk...';

  const { data, error } = await db.auth.signInWithPassword({
    email: loginEmail.value.trim(),
    password: loginPassword.value
  });

  btnLogin.disabled = false;
  btnLogin.textContent = 'Masuk';

  if (error) {
    authError.textContent = 'Login gagal: ' + error.message;
    return;
  }
  showApp(data.user, true);
});

pickDaily.addEventListener('click', () => {
  choiceModal.classList.add('hidden');
  switchView('daily');
});

pickSavings.addEventListener('click', () => {
  choiceModal.classList.add('hidden');
  switchView('savings');
});

pickWishlist.addEventListener('click', () => {
  choiceModal.classList.add('hidden');
  switchView('wishlist');
});

navDaily.addEventListener('click', () => switchView('daily'));
navSavings.addEventListener('click', () => switchView('savings'));
navWishlist.addEventListener('click', () => switchView('wishlist'));

btnLogout.addEventListener('click', async () => {
  await db.auth.signOut();
  showAuth();
});

// Event Transaksi
typeInput.addEventListener('change', populateCategories);
filterMonth.addEventListener('change', renderMonthly);
filterYear.addEventListener('input', renderMonthly);
filterDate.addEventListener('change', renderDaily);

btnModeMonth.addEventListener('click', () => {
  recapMode = 'month';
  recapTitle.textContent = 'Recap Bulanan';
  btnModeMonth.classList.add('active');
  btnModeYear.classList.remove('active');
  filterMonth.classList.remove('hidden');
  filterYear.classList.add('hidden');
  renderMonthly();
});

btnModeYear.addEventListener('click', () => {
  recapMode = 'year';
  recapTitle.textContent = 'Recap Tahunan';
  btnModeYear.classList.add('active');
  btnModeMonth.classList.remove('active');
  filterYear.classList.remove('hidden');
  filterMonth.classList.add('hidden');
  renderMonthly();
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = Number(amountInput.value.replace(/\D/g, ''));
  if (!nameInput.value.trim() || amount <= 0) return;

  btnSave.disabled = true;
  appStatus.textContent = 'Menyimpan...';

  const payload = {
    type: typeInput.value,
    date: dateInput.value,
    name: nameInput.value.trim(),
    category: categoryInput.value,
    amount
  };

  const { data, error } = await db
    .from('transactions')
    .insert(payload)
    .select()
    .single();

  btnSave.disabled = false;

  if (error) {
    appStatus.textContent = 'Gagal menyimpan: ' + error.message;
    return;
  }

  transactions.unshift(data);
  filterDate.value = data.date;
  filterMonth.value = data.date.slice(0, 7);
  filterYear.value = data.date.slice(0, 4);
  nameInput.value = '';
  amountInput.value = '';
  appStatus.textContent = 'Tersimpan ke Supabase!';
  renderMonthly();
  renderDaily();
  setTimeout(() => { appStatus.textContent = ''; }, 2000);
});

// Event Tabungan
savForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = Number(savAmountInput.value.replace(/\D/g, ''));
  if (!savNameInput.value.trim() || amount <= 0) return;

  btnSavSave.disabled = true;
  savStatus.textContent = 'Menyimpan...';

  const { data, error } = await db
    .from('savings')
    .insert({
      date: savDateInput.value,
      name: savNameInput.value.trim(),
      amount
    })
    .select()
    .single();

  btnSavSave.disabled = false;

  if (error) {
    savStatus.textContent = 'Gagal menyimpan: ' + error.message;
    return;
  }

  savings.unshift(data);
  savNameInput.value = '';
  savAmountInput.value = '';
  savStatus.textContent = 'Tabungan tersimpan!';
  renderSavings();
  setTimeout(() => { savStatus.textContent = ''; }, 2000);
});

// Event Wishlist
wishForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const price = Number(wishPriceInput.value.replace(/\D/g, ''));
  if (!wishNameInput.value.trim() || price <= 0) return;

  btnWishSave.disabled = true;
  wishStatus.textContent = 'Menyimpan...';

  const { data, error } = await db
    .from('wishlists')
    .insert({
      name: wishNameInput.value.trim(),
      estimated_price: price,
      priority: wishPriorityInput.value,
      url: wishUrlInput.value.trim() || null,
      purchased: false
    })
    .select()
    .single();

  btnWishSave.disabled = false;

  if (error) {
    wishStatus.textContent = 'Gagal menyimpan: ' + error.message;
    return;
  }

  wishlists.unshift(data);
  wishNameInput.value = '';
  wishPriceInput.value = '';
  wishUrlInput.value = '';
  wishStatus.textContent = 'Wishlist tersimpan!';
  renderWishlists();
  setTimeout(() => { wishStatus.textContent = ''; }, 2000);
});

bindCommaFormat(amountInput);
bindCommaFormat(savAmountInput);
bindCommaFormat(wishPriceInput);

// Inisialisasi awal
const today = getTodayISO();
dateInput.value = today;
savDateInput.value = today;
filterDate.value = today;
filterMonth.value = today.slice(0, 7);
filterYear.value = today.slice(0, 4);
populateCategories();

db.auth.getSession().then(({ data: { session } }) => {
  if (session?.user) {
    showApp(session.user, false);
  } else {
    showAuth();
  }
});
