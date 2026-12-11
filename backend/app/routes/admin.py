"""API do painel administrativo: produtos e pedidos."""
from flask import Blueprint, jsonify

from ..extensions import db
from ..models import Order, Product
from .api import list_products
from .decorators import admin_required
from .helpers import bad_request, json_body, parse_price, text

admin_bp = Blueprint("admin", __name__)

DEFAULT_PRODUCT_IMAGE = (
    "https://images.unsplash.com/photo-1574071318508-1cdbab80d002"
    "?auto=format&fit=crop&w=900&q=80"
)
CATEGORIES = ("Pizzas", "Bebidas", "Combos", "Sobremesas", "Ofertas")
ORDER_STATUSES = ("Recebido", "Em preparo", "Saiu para entrega", "Concluído", "Cancelado")


def _image_url(value):
    """Aceita somente http(s); vazio usa a imagem padrão."""
    url = text(value, 500)
    if not url:
        return DEFAULT_PRODUCT_IMAGE
    if not url.lower().startswith(("https://", "http://")):
        raise ValueError("A URL da imagem deve começar com http:// ou https://.")
    return url


def _apply_product_data(product, data, creating):
    """Valida os campos enviados e os aplica ao produto. Levanta ValueError se inválido."""
    if creating or "name" in data:
        name = text(data.get("name"), 120)
        if not name:
            raise ValueError("Informe o nome do produto.")
        product.name = name
    if "description" in data or creating:
        product.description = text(data.get("description"), 1000)
    if creating or "category" in data:
        category = text(data.get("category"), 40)
        if category not in CATEGORIES:
            raise ValueError("Categoria inválida.")
        product.category = category
    if creating or "price" in data:
        price = parse_price(data.get("price"), "preço")
        if price <= 0:
            raise ValueError("O preço deve ser maior que zero.")
        product.price = price
    if "old_price" in data:  # vazio limpa o preço original
        product.old_price = parse_price(data.get("old_price"), "preço original", allow_empty=True)
    if creating or "image" in data:
        product.image = _image_url(data.get("image"))


@admin_bp.route("/products", methods=["GET"])
@admin_required
def products():
    return list_products()


@admin_bp.route("/products", methods=["POST"])
@admin_required
def create_product():
    data = json_body()
    if data is None:
        return bad_request("Envie os dados em JSON.")
    product = Product()
    try:
        _apply_product_data(product, data, creating=True)
    except ValueError as err:
        return bad_request(str(err))
    db.session.add(product)
    db.session.commit()
    return jsonify(ok=True, id=product.id), 201


@admin_bp.route("/products/<int:product_id>", methods=["PUT"])
@admin_required
def update_product(product_id):
    product = db.get_or_404(Product, product_id)
    data = json_body()
    if data is None:
        return bad_request("Envie os dados em JSON.")
    try:
        _apply_product_data(product, data, creating=False)
    except ValueError as err:
        db.session.rollback()
        return bad_request(str(err))
    db.session.commit()
    return jsonify(ok=True)


@admin_bp.route("/products/<int:product_id>", methods=["DELETE"])
@admin_required
def delete_product(product_id):
    product = db.get_or_404(Product, product_id)
    product.active = False  # exclusão lógica: pedidos antigos continuam referenciando o produto
    db.session.commit()
    return jsonify(ok=True)


@admin_bp.route("/orders")
@admin_required
def orders():
    rows = Order.query.order_by(Order.created_at.desc()).all()
    return jsonify([order.to_admin_dict() for order in rows])


@admin_bp.route("/orders/<int:order_id>", methods=["PUT"])
@admin_required
def update_order(order_id):
    order = db.get_or_404(Order, order_id)
    data = json_body()
    status = data.get("status") if data else None
    if status not in ORDER_STATUSES:
        return bad_request("Status inválido.")
    order.status = status
    db.session.commit()
    return jsonify(ok=True)
