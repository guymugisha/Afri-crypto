// ============================================
// auth.js — localStorage-based authentication
// ============================================

function getUsers() {
  return JSON.parse(localStorage.getItem('africrypto_users') || '{}');
}

function saveUsers(users) {
  localStorage.setItem('africrypto_users', JSON.stringify(users));
}

function getCurrentUser() {
  return localStorage.getItem('africrypto_current_user');
}

function switchTab(tab) {
  const loginForm    = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginTab     = document.getElementById('loginTab');
  const registerTab  = document.getElementById('registerTab');

  if (tab === 'login') {
    loginForm.style.display    = 'block';
    registerForm.style.display = 'none';
    loginTab.classList.add('active');
    registerTab.classList.remove('active');
    document.getElementById('loginError').textContent = '';
  } else {
    loginForm.style.display    = 'none';
    registerForm.style.display = 'block';
    registerTab.classList.add('active');
    loginTab.classList.remove('active');
    document.getElementById('registerError').textContent = '';
  }
}

function handleRegister() {
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirm  = document.getElementById('regConfirm').value;
  const errEl    = document.getElementById('registerError');

  if (!username || username.length < 3) {
    errEl.textContent = 'Username must be at least 3 characters.'; return;
  }
  if (password.length < 4) {
    errEl.textContent = 'Password must be at least 4 characters.'; return;
  }
  if (password !== confirm) {
    errEl.textContent = 'Passwords do not match.'; return;
  }

  const users = getUsers();
  if (users[username]) {
    errEl.textContent = 'Username already exists.'; return;
  }

  users[username] = { password, favorites: [] };
  saveUsers(users);

  errEl.style.color = 'var(--green)';
  errEl.textContent = 'Account created! Logging you in...';

  setTimeout(() => loginUser(username), 800);
}

function handleLogin() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl    = document.getElementById('loginError');

  if (!username || !password) {
    errEl.textContent = 'Please enter username and password.'; return;
  }

  const users = getUsers();
  if (!users[username] || users[username].password !== password) {
    errEl.textContent = 'Invalid username or password.'; return;
  }

  loginUser(username);
}

function loginUser(username) {
  localStorage.setItem('africrypto_current_user', username);
  document.getElementById('authOverlay').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  document.getElementById('navUsername').textContent = `👤 ${username}`;
  if (typeof initApp === 'function') initApp();
}

function handleLogout() {
  localStorage.removeItem('africrypto_current_user');
  document.getElementById('authOverlay').style.display = 'flex';
  document.getElementById('app').style.display = 'none';
  document.getElementById('loginUsername').value = '';
  document.getElementById('loginPassword').value = '';
  document.getElementById('loginError').textContent = '';
  switchTab('login');
}

function getUserFavorites() {
  const user  = getCurrentUser();
  const users = getUsers();
  return user && users[user] ? (users[user].favorites || []) : [];
}

function toggleFavorite(coinId) {
  const user  = getCurrentUser();
  if (!user) return;
  const users = getUsers();
  const favs  = users[user].favorites || [];
  const idx   = favs.indexOf(coinId);
  if (idx === -1) favs.push(coinId);
  else            favs.splice(idx, 1);
  users[user].favorites = favs;
  saveUsers(users);
  return idx === -1; // true = added
}

// Auto-login if session exists
window.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (user && getUsers()[user]) {
    loginUser(user);
  }
});
