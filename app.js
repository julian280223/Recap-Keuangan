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

// Elemen Auth
const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const btnLogin = document.getElementById('btn-login');
const authError = document.getElementById('auth-error');
const btnLogout = document.getElementById('btn-logout');
const userEmailEl = document.getElementById('user-email');

// Elemen Aplikasi
const form = document.getElementById('tx-form');
const typeInput = document.getElementById('tx-type');
const dateInput = document.getElementById('tx-date');
const nameInput = document.getElementById('tx-name');
const categoryInput = document.getElementById('tx-category');
const amountInput = document.getElementById('tx-amount');
const btnSave = document.getElementById('btn-save');
const appStatus = document.getElementById('app-status');

const filterMonth = document.getElementById('filter-month');
const filterDate = document.getElementById('filter-date');

const monthIncomeEl = document.getElementById('month-income');
const monthExpenseEl = document.getElementById('month-expense');
const monthBalanceEl = document.getElementById('month-balance');
const breakdownEl = document.getElementById('category-breakdown');

const dailySummaryEl = document.getElementById('daily-summary');
const txListEl = document.getElementById('tx-list');

let transactions = [];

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
  const month = filterMonth.value;
  const filtered = transactions.filter((t) => t.date.startsWith(month));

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

function renderAll() {
  renderMonthly();
  renderDaily();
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
  renderAll();
}

async function deleteTransaction(id) {
  const { error } = await db.from('transactions').delete().eq('id', id);
  if (error) {
    appStatus.textContent = 'Gagal menghapus: ' + error.message;
    return;
  }
  transactions = transactions.filter((item) => item.id !== id);
  renderAll();
}

function showApp(user) {
  authSection.classList.add('hidden');
  appSection.classList.remove('hidden');
  userEmailEl.textContent = `Login sebagai ${user.email}`;
  fetchTransactions();
}

function showAuth() {
  appSection.classList.add('hidden');
  authSection.classList.remove('hidden');
  transactions = [];
}

// Event Login & Logout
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
  showApp(data.user);
});

btnLogout.addEventListener('click', async () => {
  await db.auth.signOut();
  showAuth();
});

// Event Aplikasi
typeInput.addEventListener('change', populateCategories);
filterMonth.addEventListener('change', renderMonthly);
filterDate.addEventListener('change', renderDaily);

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
  nameInput.value = '';
  amountInput.value = '';
  appStatus.textContent = 'Tersimpan ke Supabase!';
  renderAll();
  setTimeout(() => { appStatus.textContent = ''; }, 2000);
});

amountInput.addEventListener('input', () => {
  const digits = amountInput.value.replace(/\D/g, '');
  amountInput.value = digits
    ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : '';
});


// Inisialisasi awal
const today = getTodayISO();
dateInput.value = today;
filterDate.value = today;
filterMonth.value = today.slice(0, 7);
populateCategories();

db.auth.getSession().then(({ data: { session } }) => {
  if (session?.user) {
    showApp(session.user);
  } else {
    showAuth();
  }
});