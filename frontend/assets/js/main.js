/* Inicialização de todas as páginas. */

/* ---------- Minha conta ---------- */

let accountOrders = [];

async function loadOrders() {
  const res = await api('/api/orders');
  accountOrders = res.ok ? res.data : readJSON(KEYS.orders, []);
}

function orderCard(o, idx) {
  const items = (o.items || []).map((i) => `${i.quantity}x ${esc(i.name)}`).join(', ');
  return `<div class="order" style="margin-top:18px"><div class="order-top"><strong>Pedido #${esc(o.id)}</strong><span class="status">${esc(o.status)}</span></div><p style="color:#6b6b6b;margin-top:8px">${esc(o.created_at)} • ${esc(o.payment)} • ${esc(o.delivery_type)}</p><p style="margin-top:8px">${items}</p><strong style="display:block;margin-top:10px">${money(o.total)}</strong><button class="btn btn-dark" style="margin-top:12px" onclick="reorder(${idx})">PEDIR NOVAMENTE</button></div>`;
}

async function reorder(idx) {
  const order = accountOrders[idx];
  if (!order) return;
  await loadProducts(); // garante allProducts
  let skipped = 0;
  for (const it of order.items) {
    const p = it.product_id ? allProducts.find((x) => x.id === it.product_id) : null;
    if (!p) {
      skipped++;
      continue;
    }
    const existing = cart.find((c) => c.id === p.id && !c.custom);
    if (existing) existing.quantity = Math.min(existing.quantity + it.quantity, 50);
    else cart.push({ id: p.id, name: p.name, price: p.price, image: p.image, quantity: it.quantity, details: '' });
  }
  save();
  if (skipped) toast('Alguns itens (pizza montada ou indisponíveis) não foram adicionados.');
  setTimeout(() => (location.href = 'carrinho.html'), skipped ? 1400 : 0);
}

function accountTab(tab) {
  const u = getUser();
  const box = $('#accContent');
  document.querySelectorAll('.side-menu button[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'orders')
    box.innerHTML = accountOrders.length
      ? accountOrders.map(orderCard).join('')
      : '<div class="panel empty" style="margin-top:18px">Você ainda não fez pedidos.<br><br><a class="btn btn-primary" href="cardapio.html">Ver cardápio</a></div>';
  else if (tab === 'data')
    box.innerHTML = `<div class="panel" style="margin-top:18px"><h2>Dados pessoais</h2><div class="summary-row"><span>Nome</span><span>${esc(u.name)}</span></div><div class="summary-row"><span>E-mail</span><span>${esc(u.email)}</span></div><div class="summary-row"><span>Telefone</span><span>${esc(u.phone || '—')}</span></div></div>`;
  else if (tab === 'points')
    box.innerHTML = `<div class="panel" style="margin-top:18px"><h2>Pontos de fidelidade</h2><div class="summary-row total"><span>Saldo</span><span>${u.points || 0} pts</span></div><p style="color:#6b6b6b;margin-top:10px">Você ganha 1 ponto a cada R$ 10,00 em pedidos.</p></div>`;
  else box.innerHTML = '<div class="panel empty" style="margin-top:18px">Em breve.</div>';
}

async function initAccount() {
  const root = $('#accountRoot');
  if (!root) return;
  const u = getUser();
  if (!u) return void (location.href = 'login.html?next=minha-conta.html');
  await loadOrders();
  $('#accName').textContent = u.name;
  $('#accEmail').textContent = u.email;
  $('#accPoints').textContent = (u.points || 0) + ' pts';
  document.querySelectorAll('.side-menu button[data-tab]').forEach((b) =>
    b.addEventListener('click', () => accountTab(b.dataset.tab)),
  );
  $('#logoutBtn').addEventListener('click', doLogout);
  if (u.role === 'admin') $('#adminLink').style.display = '';
  accountTab('orders');
}

/* ---------- Contato: abre o e-mail do cliente já preenchido ---------- */

function initContact() {
  const f = $('#contactForm');
  if (!f) return;
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const body = `${d.message}\n\n— ${d.name} (${d.email})`;
    location.href = `mailto:contato@pizzabyte.com?subject=${encodeURIComponent('Contato pelo site — ' + d.name)}&body=${encodeURIComponent(body)}`;
    toast('Abrindo seu aplicativo de e-mail...');
  });
}

/* ---------- Início ---------- */

document.addEventListener('DOMContentLoaded', async () => {
  ensureUi();
  save();
  updateUser();
  await loadConfig();
  await refreshUser();
  initBuild();
  renderBuilder();
  if ($('#products') || $('#offers')) await loadProducts();
  if ($('#cartItems')) renderCartPage();
  renderCheckout();
  initContact();
  initAccount();
  document.querySelectorAll('form[data-auth]').forEach((f) =>
    f.addEventListener('submit', (e) => submitAuth(e, f.dataset.auth)),
  );
  const demo = $('#demoNotice');
  if (demo && net.online === false) demo.style.display = '';
});
