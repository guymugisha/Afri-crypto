// ============================================
// app.js — AfriCrypto main application logic
// APIs: CoinGecko (free) + ExchangeRate-API
// ============================================

// ---- CONFIG ----
// ExchangeRate-API free key — replace with your own from https://www.exchangerate-api.com
const EXCHANGE_API_KEY = 'YOUR_EXCHANGERATE_API_KEY';
const EXCHANGE_BASE_URL = `https://v6.exchangerate-api.com/v6/${EXCHANGE_API_KEY}/latest/USD`;
const COINGECKO_BASE    = 'https://api.coingecko.com/api/v3';

// ---- STATE ----
let allCoins       = [];
let filteredCoins  = [];
let currentSort    = { key: 'market_cap_rank', dir: 1 };
let currentCurrency = 'usd';
let fxRates        = {};         // { rwf: 1320, kes: 129, ngn: 1590, usd: 1 }
let refreshTimer   = null;

const CURRENCY_SYMBOLS = {
  usd: 'USD', rwf: 'RWF ', kes: 'KSh ', ngn: 'N'
};

const CURRENCY_NAMES = {
  rwf: 'Rwandan Franc (RWF)',
  kes: 'Kenyan Shilling (KES)',
  ngn: 'Nigerian Naira (NGN)',
  usd: 'US Dollar (USD)'
};

// ---- INIT ----
function initApp() {
  loadFxRates();
  loadCoins();
  refreshTimer = setInterval(loadCoins, 60000); // refresh every 60s
}

// ============ FOREX RATES ============
async function loadFxRates() {
  try {
    const res  = await fetch(EXCHANGE_BASE_URL);
    if (!res.ok) throw new Error('FX API error');
    const data = await res.json();

    fxRates = {
      usd: 1,
      rwf: data.conversion_rates.RWF,
      kes: data.conversion_rates.KES,
      ngn: data.conversion_rates.NGN,
    };

    renderRatesPanel();
    populateCryptoSelect();
    convertFx();
  } catch (err) {
    console.warn('FX rates unavailable, using fallback rates:', err.message);
    // Fallback rates (approximate as of early 2025)
    fxRates = { usd: 1, rwf: 1320, kes: 129, ngn: 1590 };
    renderRatesPanel();
    populateCryptoSelect();
    convertFx();
  }
}

function renderRatesPanel() {
  const grid = document.getElementById('ratesGrid');
  if (!grid) return;

  const pairs = [
    { pair: 'USD → RWF', val: fxRates.rwf,  sub: '1 USD equals' },
    { pair: 'USD → KES', val: fxRates.kes,  sub: '1 USD equals' },
    { pair: 'USD → NGN', val: fxRates.ngn,  sub: '1 USD equals' },
    { pair: 'RWF → KES', val: (fxRates.kes / fxRates.rwf).toFixed(4), sub: '1 RWF equals' },
    { pair: 'RWF → NGN', val: (fxRates.ngn / fxRates.rwf).toFixed(4), sub: '1 RWF equals' },
    { pair: 'KES → NGN', val: (fxRates.ngn / fxRates.kes).toFixed(4), sub: '1 KES equals' },
  ];

  grid.innerHTML = pairs.map(p => `
    <div class="rate-card">
      <span class="rate-pair">${p.pair}</span>
      <span class="rate-val">${fmt(p.val)}</span>
      <span class="rate-sub">${p.sub}</span>
    </div>
  `).join('');
}

// ============ COINGECKO ============
async function loadCoins() {
  showLoading(true);
  try {
    const res = await fetch(
      `${COINGECKO_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    allCoins = await res.json();
    filteredCoins = [...allCoins];
    applySort();
    renderCoins(filteredCoins);
    updateStats();
    updateTicker();
    showLoading(false);
  } catch (err) {
    console.error('CoinGecko error:', err);
    showLoading(false);
    showError(true);
  }
}

function showLoading(show) {
  const container = document.getElementById('coinsContainer');
  const errorEl   = document.getElementById('errorState');
  if (show) {
    container.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Fetching market data...</p></div>`;
    errorEl.style.display = 'none';
  }
}

function showError(show) {
  document.getElementById('errorState').style.display = show ? 'block' : 'none';
  if (show) document.getElementById('coinsContainer').innerHTML = '';
}

// ============ RENDER COINS ============
function renderCoins(coins) {
  const container  = document.getElementById('coinsContainer');
  const favorites  = getUserFavorites();
  const rate       = fxRates[currentCurrency] || 1;
  const sym        = CURRENCY_SYMBOLS[currentCurrency];

  if (!coins.length) {
    container.innerHTML = `<div class="empty-state"><p>No coins match your search.</p></div>`;
    return;
  }

  container.innerHTML = coins.map((coin, i) => {
    const price    = (coin.current_price * rate);
    const mcap     = coin.market_cap  * rate;
    const vol      = coin.total_volume * rate;
    const chg      = coin.price_change_percentage_24h || 0;
    const isFav    = favorites.includes(coin.id);
    const chgClass = chg >= 0 ? 'pos' : 'neg';
    const chgSign  = chg >= 0 ? '+' : '';

    return `
      <div class="coin-row" id="row-${coin.id}">
        <span class="coin-rank">${coin.market_cap_rank}</span>
        <div class="coin-info">
          <img class="coin-img" src="${coin.image}" alt="${coin.name}" loading="lazy" />
          <div>
            <div class="coin-name">${coin.name}</div>
            <div class="coin-symbol">${coin.symbol}</div>
          </div>
        </div>
        <span class="coin-price">${sym}${fmtPrice(price)}</span>
        <span class="coin-change ${chgClass}">${chgSign}${chg.toFixed(2)}%</span>
        <span class="coin-mcap">${sym}${fmtLarge(mcap)}</span>
        <span class="coin-vol">${sym}${fmtLarge(vol)}</span>
        <button class="fav-btn ${isFav ? 'active' : ''}" onclick="handleFav('${coin.id}')" title="Toggle favorite">★</button>
      </div>
    `;
  }).join('');
}

// ============ FAVORITES ============
function handleFav(coinId) {
  const added  = toggleFavorite(coinId);
  const btn    = document.querySelector(`#row-${coinId} .fav-btn`);
  if (btn) btn.classList.toggle('active', added);

  // re-render favorites section if visible
  if (document.getElementById('favoritesSection').style.display !== 'none') {
    renderFavorites();
  }
}

function renderFavorites() {
  const favorites  = getUserFavorites();
  const container  = document.getElementById('favoritesContainer');
  const favCoins   = allCoins.filter(c => favorites.includes(c.id));

  if (!favCoins.length) {
    container.innerHTML = `<div class="empty-state"><p>★ No favorites yet. Star coins from the dashboard!</p></div>`;
    return;
  }

  // Reuse renderCoins logic but into favorites container
  const rate = fxRates[currentCurrency] || 1;
  const sym  = CURRENCY_SYMBOLS[currentCurrency];

  container.innerHTML = favCoins.map(coin => {
    const price = coin.current_price * rate;
    const chg   = coin.price_change_percentage_24h || 0;
    const chgClass = chg >= 0 ? 'pos' : 'neg';
    const chgSign  = chg >= 0 ? '+' : '';

    return `
      <div class="coin-row" id="fav-row-${coin.id}">
        <span class="coin-rank">${coin.market_cap_rank}</span>
        <div class="coin-info">
          <img class="coin-img" src="${coin.image}" alt="${coin.name}" loading="lazy" />
          <div>
            <div class="coin-name">${coin.name}</div>
            <div class="coin-symbol">${coin.symbol}</div>
          </div>
        </div>
        <span class="coin-price">${sym}${fmtPrice(price)}</span>
        <span class="coin-change ${chgClass}">${chgSign}${chg.toFixed(2)}%</span>
        <span class="coin-mcap">${sym}${fmtLarge(coin.market_cap * rate)}</span>
        <span class="coin-vol">${sym}${fmtLarge(coin.total_volume * rate)}</span>
        <button class="fav-btn active" onclick="handleFavRemove('${coin.id}')" title="Remove favorite">★</button>
      </div>
    `;
  }).join('');
}

function handleFavRemove(coinId) {
  toggleFavorite(coinId);
  renderFavorites();
  // update dashboard button too
  const btn = document.querySelector(`#row-${coinId} .fav-btn`);
  if (btn) btn.classList.remove('active');
}

// ============ SEARCH & SORT ============
function filterCoins() {
  const q = document.getElementById('searchInput').value.toLowerCase().trim();
  filteredCoins = allCoins.filter(c =>
    c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)
  );
  applySort();
  renderCoins(filteredCoins);
}

function sortBy(key) {
  if (currentSort.key === key) currentSort.dir *= -1;
  else { currentSort.key = key; currentSort.dir = 1; }
  applySort();
  renderCoins(filteredCoins);
}

function applySort() {
  const { key, dir } = currentSort;
  filteredCoins.sort((a, b) => {
    let av = a[key], bv = b[key];
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av < bv) return -dir;
    if (av > bv) return  dir;
    return 0;
  });
}

function changeCurrency() {
  currentCurrency = document.getElementById('currencySelect').value;
  renderCoins(filteredCoins);
  convertCrypto();
}

// ============ STATS ============
function updateStats() {
  if (!allCoins.length) return;

  const btc = allCoins.find(c => c.id === 'bitcoin');
  const eth = allCoins.find(c => c.id === 'ethereum');

  if (btc) {
    document.getElementById('btcPrice').textContent  = `$${fmtPrice(btc.current_price)}`;
    const chg = btc.price_change_percentage_24h || 0;
    const el  = document.getElementById('btcChange');
    el.textContent  = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% 24h`;
    el.style.color  = chg >= 0 ? 'var(--green)' : 'var(--red)';
  }

  if (eth) {
    document.getElementById('ethPrice').textContent  = `$${fmtPrice(eth.current_price)}`;
    const chg = eth.price_change_percentage_24h || 0;
    const el  = document.getElementById('ethChange');
    el.textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% 24h`;
    el.style.color = chg >= 0 ? 'var(--green)' : 'var(--red)';
  }

  const totalMcap = allCoins.reduce((s, c) => s + (c.market_cap || 0), 0);
  const totalVol  = allCoins.reduce((s, c) => s + (c.total_volume || 0), 0);
  document.getElementById('totalMcap').textContent = `$${fmtLarge(totalMcap)}`;
  document.getElementById('totalVol').textContent  = `$${fmtLarge(totalVol)}`;
}

// ============ TICKER ============
function updateTicker() {
  const top10  = allCoins.slice(0, 10);
  const ticker = document.getElementById('tickerTrack');
  const content = top10.map(c => {
    const chg  = c.price_change_percentage_24h || 0;
    const sign = chg >= 0 ? '▲' : '▼';
    return `&nbsp;&nbsp;&nbsp;${c.symbol.toUpperCase()} $${fmtPrice(c.current_price)} ${sign}${Math.abs(chg).toFixed(2)}%`;
  }).join('  ·  ');
  ticker.innerHTML = content + '&nbsp;&nbsp;&nbsp;' + content; // duplicate for seamless loop
}

// ============ CONVERTER ============
function populateCryptoSelect() {
  const sel = document.getElementById('cryptoCoin');
  if (!sel || !allCoins.length) return;
  sel.innerHTML = '<option value="">Select coin...</option>' +
    allCoins.slice(0, 50).map(c =>
      `<option value="${c.id}" data-price="${c.current_price}">${c.name} (${c.symbol.toUpperCase()})</option>`
    ).join('');
}

function convertCrypto() {
  const amount   = parseFloat(document.getElementById('cryptoAmount').value) || 0;
  const sel      = document.getElementById('cryptoCoin');
  const currency = document.getElementById('cryptoToCurrency').value;
  const resultEl = document.getElementById('cryptoResult');
  const rateEl   = document.getElementById('cryptoRate');

  if (!sel.value) { resultEl.textContent = 'Select a coin to convert'; return; }

  const coinPrice = parseFloat(sel.selectedOptions[0]?.dataset.price || 0);
  if (!coinPrice) { resultEl.textContent = '—'; return; }

  const usdVal  = amount * coinPrice;
  const fxRate  = fxRates[currency] || 1;
  const result  = usdVal * fxRate;
  const sym     = CURRENCY_SYMBOLS[currency];

  resultEl.textContent = `${sym}${fmt(result.toFixed(2))}`;
  rateEl.textContent   = `1 ${sel.selectedOptions[0].text.split('(')[1]?.replace(')', '') || ''} = ${sym}${fmt((coinPrice * fxRate).toFixed(2))}`;
}

function convertFx() {
  const amount  = parseFloat(document.getElementById('fxAmount').value) || 0;
  const from    = document.getElementById('fxFrom').value;
  const to      = document.getElementById('fxTo').value;
  const resultEl = document.getElementById('fxResult');
  const rateEl   = document.getElementById('fxRate');

  if (!fxRates[from] || !fxRates[to]) { resultEl.textContent = 'Loading rates...'; return; }

  const usdVal = amount / fxRates[from];
  const result = usdVal * fxRates[to];
  const sym    = CURRENCY_SYMBOLS[to];
  const rate   = fxRates[to] / fxRates[from];

  resultEl.textContent = `${sym}${fmt(result.toFixed(2))}`;
  rateEl.textContent   = `1 ${from.toUpperCase()} = ${sym}${fmt(rate.toFixed(4))} · Powered by ExchangeRate-API`;
}

// ============ NAV ============
function showSection(name) {
  ['dashboard', 'converter', 'favorites'].forEach(s => {
    document.getElementById(`${s}Section`).style.display = s === name ? 'block' : 'none';
  });

  document.querySelectorAll('.nav-link').forEach((btn, i) => {
    btn.classList.toggle('active', ['dashboard','converter','favorites'][i] === name);
  });

  if (name === 'favorites') renderFavorites();
  if (name === 'converter') {
    populateCryptoSelect();
    convertFx();
    convertCrypto();
  }
}

// ============ UTILS ============
function fmt(n) {
  const num = parseFloat(n);
  if (isNaN(num)) return '—';
  return num.toLocaleString();
}

function fmtPrice(n) {
  if (n >= 1000)  return n.toLocaleString('en', { maximumFractionDigits: 2 });
  if (n >= 1)     return n.toLocaleString('en', { maximumFractionDigits: 4 });
  if (n >= 0.001) return n.toFixed(6);
  return n.toExponential(4);
}

function fmtLarge(n) {
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3)  return (n / 1e3).toFixed(2) + 'K';
  return n.toFixed(2);
}
