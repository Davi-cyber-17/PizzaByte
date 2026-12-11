/* Painel administrativo: pedidos e produtos. Todo texto vindo da API é escapado. */
const money = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const CATEGORIES = ['Pizzas', 'Bebidas', 'Combos', 'Sobremesas', 'Ofertas'];
const STATUSES = ['Recebido', 'Em preparo', 'Saiu para entrega', 'Concluído', 'Cancelado'];
let adminProducts = [];

function modal(h) {
  $('#modalContent').innerHTML = h;
  $('#modal').classList.add('show');
}
function closeModal() {
  $('#modal').classList.remove('show');
}

async function adminFetch(url, options) {
  const r = await fetch(url, options);
  if (r.status === 401) {
    location.href = '/login.html?next=/admin';
    throw new Error('Sessão expirada');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Erro ao falar com o servidor.');
  return data;
}

async function load() {
  try {
    const [orders, products] = await Promise.all([
      adminFetch('/api/admin/orders'),
      adminFetch('/api/admin/products'),
    ]);
    adminProducts = products;
    $('#aOrders').textContent = orders.length;
    $('#aProducts').textContent = products.length;
    $('#aRevenue').textContent = money(
      orders.filter((o) => o.status !== 'Cancelado').reduce((s, o) => s + o.total, 0),
    );
    $('#orderTable').innerHTML =
      orders
        .map(
          (o) =>
            `<tr><td>#${o.id}</td><td>${esc(o.customer)}</td><td>${money(o.total)}</td><td>${esc(o.payment)}</td><td>${esc(o.delivery_type)}</td><td style="white-space:pre-line">${esc(o.address)}</td><td><select onchange="updateStatus(${o.id}, this)">${STATUSES.map(
              (s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`,
            ).join('')}</select></td></tr>`,
        )
        .join('') || '<tr><td colspan="7">Nenhum pedido ainda.</td></tr>';
    $('#productTable').innerHTML =
      products
        .map(
          (p) =>
            `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td><div class="admin-actions"><button class="mini edit" onclick="openEdit(${p.id})">Editar</button><button class="mini danger" onclick="deleteProduct(${p.id})">Excluir</button></div></td></tr>`,
        )
        .join('') || '<tr><td colspan="4">Nenhum produto ativo.</td></tr>';
  } catch (err) {
    if (err.message !== 'Sessão expirada') alert(err.message);
  }
}

function openProductForm(p = null) {
  const categoryOptions = CATEGORIES.map(
    (c) => `<option ${p && p.category === c ? 'selected' : ''}>${c}</option>`,
  ).join('');
  modal(
    `<button class="modal-close" onclick="closeModal()">×</button><h2>${p ? 'Editar produto' : 'Novo produto'}</h2><form class="admin-form" onsubmit="saveProduct(event, ${p ? p.id : 'null'})"><input name="name" placeholder="Nome" value="${esc(p?.name)}" required><textarea name="description" placeholder="Descrição">${esc(p?.description)}</textarea><select name="category">${categoryOptions}</select><input name="price" type="number" step="0.01" min="0.01" placeholder="Preço" value="${esc(p?.price)}" required><input name="old_price" type="number" step="0.01" min="0" placeholder="Preço original (opcional)" value="${esc(p?.old_price)}"><input name="image" placeholder="URL da imagem (opcional)" value="${esc(p?.image)}"><button class="btn primary">SALVAR</button></form>`,
  );
}
function openEdit(id) {
  const product = adminProducts.find((p) => p.id === id);
  if (product) openProductForm(product);
}

async function saveProduct(e, id) {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  try {
    await adminFetch(id ? '/api/admin/products/' + id : '/api/admin/products', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    closeModal();
    load();
  } catch (err) {
    if (err.message !== 'Sessão expirada') alert(err.message);
  }
}

async function deleteProduct(id) {
  if (!confirm('Desativar este produto?')) return;
  try {
    await adminFetch('/api/admin/products/' + id, { method: 'DELETE' });
    load();
  } catch (err) {
    if (err.message !== 'Sessão expirada') alert(err.message);
  }
}

async function updateStatus(id, select) {
  try {
    await adminFetch('/api/admin/orders/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: select.value }),
    });
  } catch (err) {
    if (err.message !== 'Sessão expirada') alert(err.message);
    load(); // volta o seletor ao valor real
  }
}

load();
