/* Monte sua Pizza: tamanho, massa, borda, molho, sabores (1 a 4) e adicionais.
   As opções e os preços vêm de appConfig.builder (backend ou cópia local).
   O servidor recalcula o preço ao receber o pedido. */

const build = {
  size: { name: 'Grande', price: 0 },
  dough: { name: 'Tradicional', price: 0 },
  edge: { name: 'Tradicional', price: 0 },
  sauce: { name: 'Especial da casa', price: 0 },
  count: { name: '1 sabor', n: 1 },
  flavors: [],
  extras: [],
};

const frac = { 1: '', 2: '½ ', 3: '⅓ ', 4: '¼ ' };

function optList(key) {
  if (key === 'count') return [1, 2, 3, 4].map((n) => [n + (n > 1 ? ' sabores' : ' sabor'), 0]);
  return appConfig.builder[key];
}

function optPrice(key, name) {
  return optList(key).find((o) => o[0] === name)?.[1] ?? 0;
}

/* Define o estado inicial com os preços reais da configuração carregada. */
function initBuild() {
  for (const key of ['size', 'dough', 'edge', 'sauce']) {
    const name = build[key].name;
    build[key] = { name, price: optPrice(key, name) };
  }
}

function maxFlavors() {
  return appConfig.max_flavors[build.size.name] || 1;
}

function flavorExtra() {
  return Math.max(0, ...build.flavors.map((n) => optPrice('flavors', n)));
}

function buildTotal() {
  const total =
    build.size.price +
    build.dough.price +
    build.edge.price +
    build.sauce.price +
    flavorExtra() +
    build.extras.reduce((s, n) => s + optPrice('extras', n), 0);
  return Math.round(total * 100) / 100;
}

function flavorText() {
  return build.flavors.map((f) => frac[build.count.n] + f).join(' + ');
}

function isSelected(key, name) {
  return Array.isArray(build[key]) ? build[key].includes(name) : build[key].name === name;
}

function renderBuilder() {
  const el = $('#builderSteps');
  if (!el) return;
  const steps = [
    ['size', '1. Escolha o tamanho'],
    ['dough', '2. Escolha a massa'],
    ['edge', '3. Escolha a borda'],
    ['sauce', '4. Escolha o molho'],
    ['count', '5. Quantos sabores?'],
    ['flavors', `6. Escolha os sabores (${build.flavors.length}/${build.count.n})`],
    ['extras', '7. Adicionais'],
  ];
  el.innerHTML = steps
    .map(
      ([key, title]) =>
        `<div class="step-title">${title}</div><div class="option-grid">${optList(key)
          .map(
            ([name, price], idx) =>
              `<button type="button" class="option ${isSelected(key, name) ? 'active' : ''}" ${key === 'count' && idx + 1 > maxFlavors() ? 'disabled' : ''} data-key="${key}" data-idx="${idx}">${esc(name)}${price ? ` +${money(price)}` : ''}</button>`,
          )
          .join('')}</div>`,
    )
    .join('');
  el.querySelectorAll('.option').forEach((b) =>
    b.addEventListener('click', () => {
      const key = b.dataset.key;
      const [name, price] = optList(key)[Number(b.dataset.idx)];
      choose(key, name, price);
    }),
  );
  updateBuild();
}

function choose(k, n, p) {
  if (k === 'flavors') {
    if (build.flavors.includes(n)) build.flavors = build.flavors.filter((x) => x !== n);
    else if (build.count.n === 1) build.flavors = [n];
    else if (build.flavors.length >= build.count.n) {
      toast(`Você já escolheu ${build.count.n} sabores. Remova um para trocar.`);
      return;
    } else build.flavors.push(n);
  } else if (k === 'count') {
    build.count = { name: n, n: parseInt(n, 10) };
    build.flavors = build.flavors.slice(0, build.count.n);
  } else if (k === 'extras') {
    if (build.extras.includes(n)) build.extras = build.extras.filter((x) => x !== n);
    else build.extras.push(n);
  } else {
    build[k] = { name: n, price: p };
    if (k === 'size' && build.count.n > maxFlavors()) {
      const m = maxFlavors();
      build.count = { name: m + (m > 1 ? ' sabores' : ' sabor'), n: m };
      build.flavors = build.flavors.slice(0, m);
    }
  }
  renderBuilder();
}

function updateBuild() {
  if ($('#buildTotal')) $('#buildTotal').textContent = money(buildTotal());
  if ($('#buildDetails')) {
    const missing = build.count.n - build.flavors.length;
    const flavors = flavorText()
      ? flavorText() + (missing > 0 ? ` (faltam ${missing})` : '')
      : 'selecione ' + (build.count.n > 1 ? build.count.n + ' sabores' : 'o sabor');
    $('#buildDetails').textContent = `${build.size.name} • ${build.dough.name} • ${build.edge.name} • ${flavors}`;
  }
  if ($('#buildName')) $('#buildName').textContent = 'Pizza personalizada';
}

function addCustomPizza() {
  if (build.flavors.length < build.count.n)
    return toast(
      build.count.n > 1
        ? `Escolha ${build.count.n} sabores (faltam ${build.count.n - build.flavors.length}).`
        : 'Escolha o sabor da pizza.',
    );
  const details = `${build.size.name}, massa ${build.dough.name}, borda ${build.edge.name}, molho ${build.sauce.name}; ${build.count.n > 1 ? 'sabores (partes iguais)' : 'sabor'}: ${flavorText()}; adicionais: ${build.extras.length ? build.extras.join(', ') : 'nenhum'}`;
  cart.push({
    key: 'custom-' + Date.now(),
    id: null,
    name: 'Pizza personalizada',
    price: buildTotal(),
    image:
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=500&q=80',
    quantity: 1,
    details,
    custom: {
      size: build.size.name,
      dough: build.dough.name,
      edge: build.edge.name,
      sauce: build.sauce.name,
      flavors: [...build.flavors],
      extras: [...build.extras],
    },
  });
  save();
  toast('Sua pizza personalizada foi adicionada!');
  openCart();
}
