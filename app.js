const STORAGE_KEY = 'recap_keuangan_data_v1';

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

function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTransactions(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Ambil elemen halaman
const form = document.getElementById('tx-form');
const typeInput = document.getElementById('tx-type');
const dateInput = document.getElementById('tx-date');
const nameInput = document.getElementById('tx-name');
const categoryInput = document.getElementById('tx-category');
const amountInput = document.getElementById('tx-amount');

const filterMonth = document.getElementById('filter-month');
const filterDate = document.getElementById('filter-date');

const monthIncomeEl = document.getElementById('month-income');
const monthExpenseEl = document.getElementById('month-expense');
const monthBalanceEl = document.getElementById('month-balance');
const breakdownEl = document.getElementById('category-breakdown');

const dailySummaryEl = document.getElementById('daily-summary');
const txListEl = document.getElementById('tx-list');

let transactions = loadTransactions();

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
  const month = filterMonth.value; // format: YYYY-MM
  const filtered = transactions.filter((t) => t.date.startsWith(month));

  let income = 0;
  let expense = 0;
  const catTotals = {};

  filtered.forEach((t) => {
    if (t.type === 'income') {
      income += t.amount;
    } else {
      expense += t.amount;
      catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
    }
  });

  monthIncomeEl.textContent = formatRupiah(income);
  monthExpenseEl.textContent = formatRupiah(expense);
  monthBalanceEl.textContent = formatRupiah(income - expense);

  breakdownEl.innerHTML = '';
  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  if (entries.length > 0) {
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
}

function renderDaily() {
  const date = filterDate.value;
  const filtered = transactions.filter((t) => t.date === date);

  let dayIncome = 0;
  let dayExpense = 0;
  filtered.forEach((t) => {
    if (t.type === 'income') dayIncome += t.amount;
    else dayExpense += t.amount;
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
    amount.textContent = `${t.type === 'income' ? '+' : '-'}${formatRupiah(t.amount)}`;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-del';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', () => {
      transactions = transactions.filter((item) => item.id !== t.id);
      saveTransactions(transactions);
      renderAll();
    });

    right.append(amount, delBtn);
    li.append(info, right);
    txListEl.appendChild(li);
  });
}

function renderAll() {
  renderMonthly();
  renderDaily();
}

// Event listeners
typeInput.addEventListener('change', populateCategories);
filterMonth.addEventListener('change', renderMonthly);
filterDate.addEventListener('change', renderDaily);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = Number(amountInput.value);
  if (!nameInput.value.trim() || amount <= 0) return;

  const newTx = {
    id: Date.now(),
    type: typeInput.value,
    date: dateInput.value,
    name: nameInput.value.trim(),
    category: categoryInput.value,
    amount
  };

  transactions.unshift(newTx);
  saveTransactions(transactions);

  // Arahkan filter ke tanggal & bulan yang barusan diinput
  filterDate.value = newTx.date;
  filterMonth.value = newTx.date.slice(0, 7);

  nameInput.value = '';
  amountInput.value = '';
  renderAll();
});

// Inisialisasi awal
const today = getTodayISO();
dateInput.value = today;
filterDate.value = today;
filterMonth.value = today.slice(0, 7);
populateCategories();
renderAll();