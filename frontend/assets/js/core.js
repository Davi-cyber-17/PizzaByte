/* Núcleo: estado, helpers, comunicação com a API, toast, modal e navegação.
 *
 * O site funciona de dois jeitos:
 *  - com o backend Flask (python run.py): produtos, login e pedidos vêm do servidor;
 *  - sem backend (arquivos estáticos / hospedagem simples): modo demonstração, com dados
 *    locais. A detecção é automática (ver api()).
 */

const KEYS = { cart: 'pb_cart', user: 'pb_user', orders: 'pb_orders' };

const $ = (s) => document.querySelector(s);

const FALLBACK_IMG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 90'><rect width='120' height='90' fill='%23f7f3ee'/></svg>";

function esc(v) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

function money(v) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

/* Configuração padrão (modo demonstração). Com backend, é substituída por /api/config.
   Mantenha igual a backend/app/pricing.py. */
const appConfig = {
  builder: {
    size: [['Pequena', 34.9], ['Média', 42.9], ['Grande', 49.9], ['Família', 59.9]],
    dough: [['Tradicional', 0], ['Fina', 2], ['Pan', 5]],
    edge: [['Tradicional', 0], ['Catupiry', 7], ['Cheddar', 7], ['Chocolate', 9]],
    sauce: [['Tradicional', 0], ['Especial da casa', 2], ['Picante', 2]],
    flavors: [['Calabresa', 0], ['Margherita', 0], ['Frango cremoso', 2], ['Portuguesa', 2]],
    extras: [
      ['Bacon', 5], ['Calabresa', 5], ['Queijo', 4], ['Frango', 5],
      ['Catupiry', 5], ['Cebola', 2], ['Tomate', 2], ['Milho', 2],
    ],
  },
  max_flavors: { Pequena: 2, Média: 2, Grande: 3, Família: 4 },
  delivery_fee: 7.9,
  free_shipping_min: 80,
  payments: ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro'],
  delivery_types: ['Entrega', 'Retirada na loja'],
};

/* online: null = ainda não sabemos | true = backend respondendo | false = modo demonstração */
const net = { online: null };

/* Chamada à API. Devolve {offline:true} quando não há backend (rede falhou ou a resposta
   não é JSON, como a página 404 de uma hospedagem estática). */
async function api(path, options = {}) {
  try {
    const r = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
    });
    if (!(r.headers.get('content-type') || '').includes('application/json')) {
      net.online = false;
      return { offline: true };
    }
    const data = await r.json();
    net.online = true;
    return { ok: r.ok, status: r.status, data };
  } catch {
    net.online = false;
    return { offline: true };
  }
}

async function loadConfig() {
  const res = await api('/api/config');
  if (res.ok) Object.assign(appConfig, res.data);
}

/* ---------- Carrinho ---------- */

function loadCart() {
  // Cada nova visita (aba/janela nova) começa com o carrinho vazio. Dentro da mesma visita
  // o carrinho é mantido ao trocar de página, recarregar ou ir ao login e voltar.
  try {
    if (!sessionStorage.getItem('pb_session')) {
      sessionStorage.setItem('pb_session', '1');
      localStorage.removeItem(KEYS.cart);
      localStorage.removeItem('sdf_cart');
    }
  } catch {
    /* sessionStorage indisponível: segue com o comportamento normal */
  }
  // Migra o carrinho antigo (chave sdf_cart) descartando itens sem preço.
  const old = readJSON('sdf_cart', null);
  if (old && !localStorage.getItem(KEYS.cart)) {
    const migrated = old.filter((i) => i && i.price > 0 && i.quantity > 0 && i.name);
    localStorage.setItem(KEYS.cart, JSON.stringify(migrated));
  }
  localStorage.removeItem('sdf_cart');
  localStorage.removeItem('sdf_user');
  const items = readJSON(KEYS.cart, []);
  return Array.isArray(items) ? items.filter((i) => i && i.price > 0 && i.quantity > 0) : [];
}

let cart = loadCart();

function save() {
  try {
    localStorage.setItem(KEYS.cart, JSON.stringify(cart));
  } catch {
    /* armazenamento indisponível: o carrinho vale só para esta visita */
  }
  const total = cart.reduce((s, i) => s + i.quantity, 0);
  document.querySelectorAll('#cartCount, .cart-count').forEach((c) => (c.textContent = total));
}

function cartSubtotal() {
  return Math.round(cart.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
}

/* Mesma regra do servidor (pricing.delivery_fee). */
function shippingFee(subtotal, type = 'Entrega') {
  if (type !== 'Entrega' || subtotal <= 0 || subtotal >= appConfig.free_shipping_min) return 0;
  return appConfig.delivery_fee;
}

/* ---------- Interface comum ---------- */

function ensureUi() {
  if (!$('#toast') && !$('.toast')) document.body.insertAdjacentHTML('beforeend', '<div id="toast"></div>');
  if (!$('#modal'))
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="modal" class="modal"><div class="modal-box" id="modalContent"></div></div>',
    );
  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

let toastTimer;
function toast(t) {
  const e = $('#toast') || $('.toast');
  if (!e) return;
  e.textContent = t;
  e.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (e.style.display = 'none'), 2800);
}

let modalKind = '';
function showModal(html, kind = '') {
  modalKind = kind;
  $('#modalContent').innerHTML = html;
  $('#modal').classList.add('show');
}

function closeModal() {
  modalKind = '';
  $('#modal')?.classList.remove('show');
}

function toggleNav(force) {
  const n = $('#nav');
  if (!n) return;
  const open = typeof force === 'boolean' ? force : !n.classList.contains('open');
  n.classList.toggle('open', open);
  document.querySelectorAll('.hamb').forEach((b) => {
    b.setAttribute('aria-expanded', String(open));
    b.setAttribute('aria-controls', 'nav');
    b.textContent = open ? '✕' : '☰';
  });
}

// Fecha o menu ao clicar num link, ao apertar Esc ou ao voltar para tela larga
document.addEventListener('click', (e) => {
  if (e.target.closest('#nav a')) toggleNav(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleNav(false);
});
window.addEventListener('resize', () => {
  if (window.innerWidth > 1100) toggleNav(false);
});
