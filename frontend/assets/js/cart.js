/* Carrinho (janela lateral e página), checkout e envio do pedido. */

const TRASH_ICON =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';

function removeItem(i) {
  cart.splice(i, 1);
  save();
  rerenderCart();
}

function changeQty(i, d) {
  cart[i].quantity = Math.min(cart[i].quantity + d, 50);
  if (cart[i].quantity <= 0) cart.splice(i, 1);
  save();
  rerenderCart();
}

function cartRow(i, n) {
  return `<div class="cart-item"><img src="${esc(i.image || FALLBACK_IMG)}" alt="" onerror="this.onerror=null;this.src=FALLBACK_IMG"><div><b>${esc(i.name)}</b><small style="display:block;color:#777">${esc(i.details || '')}</small><div class="qty"><button type="button" onclick="changeQty(${n},-1)" aria-label="Diminuir">−</button>${i.quantity}<button type="button" onclick="changeQty(${n},1)" aria-label="Aumentar">+</button><button type="button" class="trash-btn" onclick="removeItem(${n})" title="Remover item" aria-label="Remover item">${TRASH_ICON}</button></div></div><strong>${money(i.price * i.quantity)}</strong></div>`;
}

function freeShippingHint(sub) {
  const missing = appConfig.free_shipping_min - sub;
  return sub > 0 && missing > 0
    ? `<small style="display:block;color:#777;margin-top:8px">Faltam ${money(missing)} para entrega grátis.</small>`
    : '';
}

function summaryRows(sub, fee) {
  return `<div class="sum summary-row"><span>Subtotal</span><b>${money(sub)}</b></div><div class="sum summary-row"><span>Taxa de entrega</span><b>${fee ? money(fee) : 'Grátis'}</b></div><div class="sum summary-row total"><span>Total</span><b>${money(sub + fee)}</b></div>`;
}

const EMPTY_CART_HTML =
  '<div class="empty">Seu carrinho está vazio.<br><br><a class="btn primary" href="cardapio.html">Ver cardápio</a></div>';

/* Redesenha o carrinho onde ele estiver aberto (janela ou página). */
function rerenderCart() {
  if ($('#cartItems')) renderCartPage();
  else if (modalKind === 'cart') openCart();
}

function openCart() {
  const sub = cartSubtotal();
  const fee = shippingFee(sub);
  showModal(
    `<button class="modal-close" onclick="closeModal()" aria-label="Fechar">×</button><h2>Seu carrinho</h2>${
      cart.length ? cart.map(cartRow).join('') : EMPTY_CART_HTML
    }<div class="cart-total">${
      cart.length
        ? `${summaryRows(sub, fee)}${freeShippingHint(sub)}<a class="btn primary full" href="checkout.html">FINALIZAR PEDIDO</a>`
        : ''
    }</div>`,
    'cart',
  );
}

/* ---------- Página do carrinho (carrinho.html) ---------- */

function renderCartPage() {
  const sub = cartSubtotal();
  const fee = shippingFee(sub);
  $('#cartItems').innerHTML = cart.length ? cart.map(cartRow).join('') : EMPTY_CART_HTML;
  $('#cartSummary').innerHTML = `<h2>Resumo</h2>${summaryRows(sub, fee)}${freeShippingHint(sub)}${
    cart.length
      ? '<a class="btn btn-primary" style="width:100%;margin-top:18px;text-align:center" href="checkout.html">FINALIZAR PEDIDO</a>'
      : ''
  }`;
}

/* ---------- Checkout (checkout.html) ---------- */

function checkoutSummaryHtml(type) {
  const sub = cartSubtotal();
  const fee = shippingFee(sub, type);
  const items = cart
    .map(
      (i) =>
        `<div class="summary-row summary-item"><span><b>${i.quantity}×</b> ${esc(i.name)}${
          i.details ? `<small>${esc(i.details)}</small>` : ''
        }</span><span>${money(i.price * i.quantity)}</span></div>`,
    )
    .join('');
  return `<h2>Resumo do pedido</h2><div class="summary-items">${items}</div>${summaryRows(sub, fee)}${freeShippingHint(
    type === 'Entrega' ? sub : 0,
  )}<button class="btn btn-primary full" id="confirmBtn" form="checkoutForm">CONFIRMAR PEDIDO</button><a class="back-link" href="carrinho.html">← Voltar ao carrinho</a>`;
}

function choicePills(name, list) {
  return list
    .map(
      (o, i) =>
        `<label class="choice"><input type="radio" name="${name}" value="${esc(o)}"${i === 0 ? ' checked' : ''}><span>${esc(o)}</span></label>`,
    )
    .join('');
}

function renderCheckout() {
  const root = $('#checkoutRoot');
  if (!root) return;
  if (!cart.length) {
    root.innerHTML = `<div class="panel">${EMPTY_CART_HTML}</div>`;
    return;
  }
  const user = getUser();
  const needLogin = net.online && !user;
  root.innerHTML = `<div class="cart-layout"><div class="panel checkout-panel">${
    needLogin
      ? '<p class="notice">Para finalizar o pedido, <a href="login.html?next=checkout.html">entre na sua conta</a> ou <a href="cadastro.html">crie uma</a>. Seu carrinho será mantido.</p>'
      : ''
  }<form id="checkoutForm" onsubmit="placeOrder(event)"><h2>Dados do pedido</h2><h3 class="step-title">1. Seus dados</h3><div class="form-grid"><div class="field"><label for="f-name">Nome</label><input id="f-name" name="name" autocomplete="name" required value="${esc(user?.name || '')}"></div><div class="field"><label for="f-phone">Telefone</label><input id="f-phone" name="phone" type="tel" autocomplete="tel" placeholder="(11) 90000-0000" required value="${esc(user?.phone || '')}"></div></div><h3 class="step-title">2. Como você quer receber?</h3><div class="choices" id="typeChoices">${choicePills('delivery_type', appConfig.delivery_types)}</div><div id="addressFields" class="form-grid"><div class="field"><label for="f-cep">CEP</label><input id="f-cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"></div><div class="field"><label for="f-number">Número</label><input id="f-number" name="number" autocomplete="off"></div><div class="field full"><label for="f-street">Endereço</label><input id="f-street" name="street" autocomplete="street-address" placeholder="Rua, complemento, bairro e cidade" required></div></div><h3 class="step-title">3. Forma de pagamento</h3><div class="choices" role="radiogroup" aria-label="Forma de pagamento">${choicePills('payment', appConfig.payments)}</div></form></div><aside class="panel checkout-summary" id="checkoutSummary">${checkoutSummaryHtml(appConfig.delivery_types[0])}</aside></div>`;

  $('#typeChoices').addEventListener('change', (e) => {
    const delivery = e.target.value === 'Entrega';
    $('#addressFields').style.display = delivery ? '' : 'none';
    $('#f-street').required = delivery;
    $('#checkoutSummary').innerHTML = checkoutSummaryHtml(e.target.value);
  });
}

function saveLocalOrder(order) {
  const orders = readJSON(KEYS.orders, []);
  orders.unshift(order);
  localStorage.setItem(KEYS.orders, JSON.stringify(orders.slice(0, 30)));
}

async function placeOrder(e) {
  e.preventDefault();
  if (!cart.length) return;
  const form = e.target;
  const d = Object.fromEntries(new FormData(form));
  const delivery = d.delivery_type === 'Entrega';

  if (d.phone.replace(/\D/g, '').length < 10) return toast('Informe um telefone com DDD.');
  if (net.online && !getUser()) {
    toast('Entre na sua conta para finalizar o pedido.');
    return void (location.href = 'login.html?next=checkout.html');
  }

  const address = delivery
    ? `${d.street.trim()}${d.number.trim() ? ', ' + d.number.trim() : ''}${d.cep.trim() ? ' — CEP ' + d.cep.trim() : ''}`
    : '';
  const btn = $('#confirmBtn');
  btn.disabled = true;

  const res = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      items: cart.map((i) =>
        i.custom ? { custom: i.custom, quantity: i.quantity } : { id: i.id, quantity: i.quantity },
      ),
      delivery_type: d.delivery_type,
      payment: d.payment,
      name: d.name,
      phone: d.phone,
      address,
    }),
  });

  let orderId;
  let total;
  if (res.offline) {
    // Modo demonstração: o pedido fica salvo apenas neste navegador.
    const sub = cartSubtotal();
    total = sub + shippingFee(sub, d.delivery_type);
    orderId = 'D' + String(Date.now()).slice(-5);
    saveLocalOrder({
      id: orderId,
      status: 'Recebido (demonstração)',
      total,
      payment: d.payment,
      delivery_type: d.delivery_type,
      created_at: new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
      items: cart.map((i) => ({
        product_id: i.custom ? null : i.id,
        name: i.name,
        quantity: i.quantity,
        unit_price: i.price,
        details: i.details || '',
      })),
    });
    const u = getUser();
    if (u) setUser({ ...u, points: (u.points || 0) + Math.floor(total / 10) });
  } else if (res.status === 401) {
    setUser(null);
    toast('Sua sessão expirou. Entre novamente.');
    return void (location.href = 'login.html?next=checkout.html');
  } else if (!res.ok) {
    btn.disabled = false;
    return toast(res.data?.error || 'Não foi possível enviar o pedido.');
  } else {
    orderId = res.data.order_id;
    total = res.data.total;
    await refreshUser(); // atualiza os pontos
  }

  cart = [];
  save();
  $('#checkoutRoot').innerHTML = `<div class="panel order-done"><div class="eyebrow">Pedido confirmado</div><h2>Pedido #${esc(orderId)} recebido!</h2><p>Total: <b>${money(total)}</b> • ${esc(d.payment)} • ${esc(d.delivery_type)}</p>${
    res.offline
      ? '<p class="muted-note">Modo demonstração: não há servidor conectado, então o pedido foi salvo só neste navegador.</p>'
      : ''
  }<a class="btn btn-primary" href="minha-conta.html">VER MEUS PEDIDOS</a></div>`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
