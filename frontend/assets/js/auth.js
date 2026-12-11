/* Autenticação: login, cadastro e sessão.
   Com backend: usa /auth/* e /api/me (sessão por cookie).
   Sem backend: modo demonstração, guardando o usuário só no navegador. */

function getUser() {
  const u = readJSON(KEYS.user, null);
  return u && typeof u.name === 'string' ? u : null;
}

function setUser(u) {
  if (u) localStorage.setItem(KEYS.user, JSON.stringify(u));
  else localStorage.removeItem(KEYS.user);
  updateUser();
}

/* Confere a sessão no servidor (quando há backend). */
async function refreshUser() {
  const res = await api('/api/me');
  if (res.ok) {
    if (res.data.authenticated) setUser(res.data.user);
    else if (getUser() && !getUser().demo) setUser(null); // sessão expirou
  }
  updateUser();
}

function updateUser() {
  const u = getUser();
  const first = u ? u.name.split(' ')[0] : '';
  const label = $('#userLabel');
  if (label) label.textContent = u ? first : 'Entrar';
  const link = $('#userLink');
  if (link) {
    link.href = u ? 'minha-conta.html' : 'login.html';
    link.title = u ? 'Minha conta' : 'Entrar';
    link.textContent = u ? first : 'Entrar';
  }
}

/* Só aceita retorno para páginas do próprio site. */
function safeNext(n) {
  return typeof n === 'string' && n && !/^[a-z][a-z0-9+.-]*:/i.test(n) && !n.startsWith('//') && !n.includes('\\')
    ? n
    : null;
}

/* ---------- Janela de login / cadastro (home) ---------- */

function authTabs(tab) {
  return `<button class="modal-close" onclick="closeModal()" aria-label="Fechar">×</button><h2>${tab === 'login' ? 'Entrar' : 'Criar conta'}</h2><div class="auth-tabs"><button class="${tab === 'login' ? 'active' : ''}" onclick="openAuth('login')">Entrar</button><button class="${tab === 'register' ? 'active' : ''}" onclick="openAuth('register')">Criar conta</button></div>`;
}

function pwField(label, name, extra = '') {
  return `<label>${label}<span class="pw"><input type="password" name="${name}" ${extra} required><button type="button" class="pw-toggle" onclick="togglePw(this)" aria-label="Mostrar senha"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label>`;
}

function togglePw(b) {
  const i = b.previousElementSibling;
  i.type = i.type === 'password' ? 'text' : 'password';
}

function openAuth(tab = 'login') {
  const demoNote =
    net.online === false
      ? '<small class="auth-note">Modo demonstração: sem servidor conectado, qualquer e-mail e senha podem ser usados.</small>'
      : '';
  showModal(
    authTabs(tab) +
      (tab === 'login'
        ? `<form class="form" onsubmit="submitAuth(event,'login')"><label>E-mail<input type="email" name="email" autocomplete="email" placeholder="voce@email.com" required></label>${pwField('Senha', 'password', 'autocomplete="current-password" placeholder="Sua senha"')}<button class="btn primary full">ENTRAR</button><p class="auth-alt">Ainda não tem conta? <a href="#" onclick="openAuth('register');return false">Criar conta</a></p>${demoNote}</form>`
        : `<form class="form" onsubmit="submitAuth(event,'register')"><label>Nome completo<input name="name" autocomplete="name" required></label><div class="form-row"><label>E-mail<input type="email" name="email" autocomplete="email" required></label><label>Telefone<input name="phone" type="tel" autocomplete="tel" placeholder="(11) 90000-0000"></label></div><div class="form-row">${pwField('Senha', 'password', 'minlength="6" autocomplete="new-password"')}${pwField('Confirmar senha', 'confirm', 'autocomplete="new-password"')}</div><button class="btn primary full">CRIAR CONTA</button><p class="auth-alt">Já tem conta? <a href="#" onclick="openAuth('login');return false">Entrar</a></p>${demoNote}</form>`),
    'auth',
  );
  setTimeout(() => document.querySelector('#modalContent input')?.focus(), 50);
}

function accountModal(u) {
  showModal(
    `<button class="modal-close" onclick="closeModal()" aria-label="Fechar">×</button><h2>Olá, ${esc(u.name.split(' ')[0])}!</h2><div class="side-menu"><a class="btn btn-dark" href="minha-conta.html">MINHA CONTA</a>${
      u.role === 'admin' ? '<a class="btn btn-dark" href="/admin">PAINEL ADMIN</a>' : ''
    }<button class="btn ghost-dark" onclick="doLogout()">SAIR</button></div>`,
    'account',
  );
}

function userClick() {
  const u = getUser();
  u ? accountModal(u) : openAuth('login');
}

/* Login e cadastro, tanto na janela quanto nas páginas login.html / cadastro.html. */
async function submitAuth(e, kind) {
  e.preventDefault();
  const form = e.target;
  const d = Object.fromEntries(new FormData(form));
  if (kind === 'register' && d.password !== d.confirm) return toast('As senhas não coincidem.');

  const btn = form.querySelector('button:not([type])');
  if (btn) btn.disabled = true;
  const res = await api(kind === 'login' ? '/auth/login' : '/auth/register', {
    method: 'POST',
    body: JSON.stringify(d),
  });
  if (btn) btn.disabled = false;

  let user;
  if (res.offline) {
    // Modo demonstração (sem servidor)
    const email = String(d.email || '').trim();
    user = { name: (d.name || email.split('@')[0] || 'Cliente').trim(), email, phone: d.phone || '', role: 'customer', points: 0, demo: true };
  } else if (!res.ok) {
    return toast(res.data?.error || 'Não foi possível continuar.');
  } else {
    user = res.data.user;
  }

  setUser(user);
  toast(kind === 'login' ? `Bem-vindo, ${user.name.split(' ')[0]}!` : 'Conta criada com sucesso!');

  if (form.dataset.auth) {
    // Página dedicada: segue para o destino pedido (?next=) ou para a home / painel.
    const next = safeNext(new URLSearchParams(location.search).get('next'));
    const dest = next || (user.role === 'admin' ? '/admin' : 'index.html');
    setTimeout(() => (location.href = dest), 700);
  } else {
    closeModal();
    if (location.pathname.endsWith('checkout.html')) renderCheckout();
  }
}

async function doLogout() {
  await api('/auth/logout', { method: 'POST' });
  setUser(null);
  closeModal();
  toast('Você saiu da conta.');
  if (location.pathname.endsWith('minha-conta.html')) setTimeout(() => (location.href = 'index.html'), 600);
}
