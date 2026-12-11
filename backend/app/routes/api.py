"""API pública da loja: produtos, configurações, sessão atual e pedidos do cliente."""
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from .. import pricing
from ..extensions import db
from ..models import Order, OrderItem, Product
from .helpers import bad_request, json_body, text

api_bp = Blueprint("api", __name__)

POINTS_PER_REAIS = 10  # 1 ponto a cada R$ 10 em pedidos


def list_products():
    """Lista produtos ativos, com filtro opcional por texto (?q=) e categoria (?category=)."""
    query = request.args.get("q", "").strip().lower()
    category = request.args.get("category", "")

    rows = Product.query.filter_by(active=True).order_by(Product.id).all()
    if query:
        rows = [
            p for p in rows
            if query in p.name.lower() or query in (p.description or "").lower()
        ]
    if category == "Ofertas":
        rows = [p for p in rows if p.old_price]
    elif category and category != "Todos":
        rows = [p for p in rows if p.category == category]
    return jsonify([p.to_dict() for p in rows])


@api_bp.route("/products")
def products():
    return list_products()


@api_bp.route("/config")
def config():
    """Regras de preço publicadas para o frontend (a conferência final é sempre no servidor)."""
    return jsonify(
        builder=pricing.BUILDER_OPTIONS,
        max_flavors=pricing.MAX_FLAVORS_BY_SIZE,
        delivery_fee=pricing.DELIVERY_FEE,
        free_shipping_min=pricing.FREE_SHIPPING_MIN,
        payments=pricing.PAYMENTS,
        delivery_types=pricing.DELIVERY_TYPES,
    )


@api_bp.route("/me")
def me():
    if not current_user.is_authenticated:
        return jsonify(authenticated=False)
    return jsonify(authenticated=True, user=current_user.to_dict(with_phone=True))


@api_bp.route("/orders", methods=["GET", "POST"])
@login_required
def orders():
    if request.method == "GET":
        rows = (
            Order.query.filter_by(user_id=current_user.id)
            .order_by(Order.created_at.desc())
            .all()
        )
        return jsonify([order.to_dict() for order in rows])
    return create_order()


def _build_lines(raw_items):
    """Valida os itens e devolve [(product_id, nome, preço, quantidade, detalhes)].

    Preço e nome vêm sempre do banco (produtos) ou do cálculo do servidor (pizza montada).
    """
    lines = []
    for raw in raw_items:
        if not isinstance(raw, dict):
            raise ValueError("Item inválido no carrinho.")

        quantity = raw.get("quantity")
        if isinstance(quantity, bool) or not isinstance(quantity, int):
            raise ValueError("Quantidade inválida.")
        if not 1 <= quantity <= pricing.MAX_QUANTITY:
            raise ValueError(f"A quantidade deve ficar entre 1 e {pricing.MAX_QUANTITY}.")

        if raw.get("custom") is not None:
            price, details = pricing.price_custom(raw["custom"])
            lines.append((None, "Pizza personalizada", price, quantity, details))
            continue

        product_id = raw.get("id")
        product = (
            db.session.get(Product, product_id)
            if isinstance(product_id, int) and not isinstance(product_id, bool)
            else None
        )
        if product is None or not product.active:
            raise ValueError("Um dos produtos do carrinho não está mais disponível.")
        lines.append((product.id, product.name, product.price, quantity, ""))
    return lines


def create_order():
    data = json_body()
    if data is None:
        return bad_request("Envie os dados em JSON.")

    raw_items = data.get("items")
    if not isinstance(raw_items, list) or not raw_items:
        return bad_request("Carrinho vazio.")
    if len(raw_items) > 30:
        return bad_request("Carrinho com itens demais.")

    delivery_type = data.get("delivery_type", "Entrega")
    payment = data.get("payment", "Pix")
    if delivery_type not in pricing.DELIVERY_TYPES:
        return bad_request("Tipo de entrega inválido.")
    if payment not in pricing.PAYMENTS:
        return bad_request("Forma de pagamento inválida.")

    contact_name = text(data.get("name"), 120) or current_user.name
    contact_phone = text(data.get("phone"), 30)
    address = text(data.get("address"), 300)
    if delivery_type == "Entrega" and not address:
        return bad_request("Informe o endereço de entrega.")

    try:
        lines = _build_lines(raw_items)
    except ValueError as err:
        return bad_request(str(err))

    subtotal = round(sum(price * qty for _, _, price, qty, _ in lines), 2)
    fee = pricing.delivery_fee(subtotal, delivery_type)
    total = round(subtotal + fee, 2)

    contact = f"{contact_name} | {contact_phone}" if contact_phone else contact_name
    order = Order(
        user_id=current_user.id,
        total=total,
        payment=payment,
        delivery_type=delivery_type,
        address=f"{contact}\n{address}" if address else contact,
    )
    db.session.add(order)
    db.session.flush()

    for product_id, name, price, qty, details in lines:
        db.session.add(
            OrderItem(
                order_id=order.id, product_id=product_id, name=name,
                quantity=qty, unit_price=price, details=details,
            )
        )

    current_user.points = (current_user.points or 0) + int(total // POINTS_PER_REAIS)
    db.session.commit()
    return jsonify(
        ok=True, order_id=order.id, subtotal=subtotal, delivery_fee=fee, total=total
    ), 201
