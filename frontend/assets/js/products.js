/* Produtos: listagem, busca, categorias e ofertas.
   Com backend, vêm de /api/products; sem ele, usa a lista demoProducts abaixo
   (mesmo cardápio do seed do backend). */

let category = 'Todos';

let allProducts = [];
let products = [];

const demoProducts = [
  {
    id: 1,
    name: 'Calabresa Especial',
    description: 'Calabresa, cebola, molho da casa e muçarela.',
    category: 'Pizzas',
    price: 49.9,
    old_price: 59.9,
    rating: 4.9,
    image:
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 2,
    name: 'Frango com Catupiry',
    description: 'Frango desfiado, catupiry, muçarela e orégano.',
    category: 'Pizzas',
    price: 54.9,
    old_price: 64.9,
    rating: 4.8,
    image:
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 3,
    name: 'Quatro Queijos',
    description: 'Muçarela, provolone, parmesão e gorgonzola.',
    category: 'Pizzas',
    price: 57.9,
    old_price: null,
    rating: 4.9,
    image:
      'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 4,
    name: 'Portuguesa Fogo',
    description: 'Presunto, ovos, cebola, ervilha, muçarela e azeitona.',
    category: 'Pizzas',
    price: 55.9,
    old_price: null,
    rating: 4.7,
    image:
      'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 5,
    name: 'Combo Família',
    description: 'Pizza grande + refrigerante 2L + sobremesa.',
    category: 'Combos',
    price: 79.9,
    old_price: 99.9,
    rating: 4.9,
    image:
      'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 6,
    name: 'Refrigerante 2L',
    description: 'Escolha seu sabor favorito.',
    category: 'Bebidas',
    price: 10.9,
    old_price: null,
    rating: 4.6,
    image:
      'https://images.unsplash.com/photo-1581636625402-29b2a704ef13?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 7,
    name: 'Brownie com Sorvete',
    description: 'Brownie quente com sorvete de creme.',
    category: 'Sobremesas',
    price: 19.9,
    old_price: null,
    rating: 4.8,
    image:
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=85',
  },
];

async function fetchProducts() {
  const res = await api('/api/products');
  allProducts = res.ok && Array.isArray(res.data) ? res.data : demoProducts;
}

function onSale(p) {
  return Boolean(p.old_price) && p.old_price > p.price;
}

async function loadProducts() {
  if (!allProducts.length) await fetchProducts();
  const q = ($('#searchInput')?.value || '').trim().toLowerCase();
  products = allProducts.filter(
    (p) =>
      (category === 'Todos' ||
        p.category === category ||
        (category === 'Ofertas' && onSale(p))) &&
      (p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)),
  );
  renderProducts();
  renderOffers();
}

function card(p) {
  const rating = Number(p.rating || 5);
  return `<article class="product-card"><div class="product-img"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src=FALLBACK_IMG">${onSale(p) ? '<span class="badge">OFERTA</span>' : ''}</div><div class="product-body"><div class="rating"><span>${rating.toFixed(1)}</span></div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="price-row"><div class="prices">${onSale(p) ? `<span class="old">${money(p.old_price)}</span>` : ''}<strong>${money(p.price)}</strong></div><button class="add" onclick="addProduct(${Number(p.id)})">Adicionar</button></div></div></article>`;
}

function renderProducts() {
  const el = $('#products');
  if (el)
    el.innerHTML = products.length
      ? products.map(card).join('')
      : '<div class="empty">Nenhum produto encontrado.</div>';
}

/* #offers: na home mostra até 4 ofertas; com data-all (página de ofertas) mostra todas. */
function renderOffers() {
  const el = $('#offers');
  if (!el) return;
  let offers = allProducts.filter(onSale);
  if (el.dataset.all === undefined) offers = offers.slice(0, 4);
  el.innerHTML = offers.length
    ? offers.map(card).join('')
    : '<div class="empty">Nenhuma oferta no momento.</div>';
}

function setCat(c, b) {
  category = c;
  document.querySelectorAll('.cats button').forEach((x) => x.classList.remove('active'));
  b.classList.add('active');
  loadProducts();
}

function focusSearch() {
  location.hash = 'cardapio';
  setTimeout(() => $('#searchInput')?.focus(), 300);
}

function addProduct(id) {
  const p = allProducts.find((x) => x.id === id);
  if (!p) return;
  const item = cart.find((i) => i.id === p.id && !i.custom);
  if (item) item.quantity = Math.min(item.quantity + 1, 50);
  else
    cart.push({ id: p.id, name: p.name, price: p.price, image: p.image, quantity: 1, details: '' });
  save();
  toast(p.name + ' adicionado ao carrinho');
}
