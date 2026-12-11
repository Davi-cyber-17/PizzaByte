"""Dados iniciais: usuário administrador e cardápio de exemplo."""
import os

from .config import IS_PRODUCTION
from .extensions import db
from .models import Product, User

ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@pizzabyte.com").lower()
DEV_ADMIN_PASSWORD = "Admin@123"  # usado somente em desenvolvimento local


def _img(photo):
    return f"https://images.unsplash.com/{photo}?auto=format&fit=crop&w=900&q=85"


# Mesmo cardápio da versão estática do site (frontend/assets/js/products.js).
PRODUCTS = [
    ("Calabresa Especial", "Calabresa, cebola, molho da casa e muçarela.", "Pizzas", 49.90, 59.90, 4.9, "photo-1574071318508-1cdbab80d002"),
    ("Frango com Catupiry", "Frango desfiado, catupiry, muçarela e orégano.", "Pizzas", 54.90, 64.90, 4.8, "photo-1565299624946-b28f40a0ae38"),
    ("Quatro Queijos", "Muçarela, provolone, parmesão e gorgonzola.", "Pizzas", 57.90, None, 4.9, "photo-1579751626657-72bc17010498"),
    ("Portuguesa Fogo", "Presunto, ovos, cebola, ervilha, muçarela e azeitona.", "Pizzas", 55.90, None, 4.7, "photo-1593560708920-61dd98c46a4e"),
    ("Combo Família", "Pizza grande + refrigerante 2L + sobremesa.", "Combos", 79.90, 99.90, 4.9, "photo-1594007654729-407eedc4be65"),
    ("Refrigerante 2L", "Escolha seu sabor favorito.", "Bebidas", 10.90, None, 4.6, "photo-1581636625402-29b2a704ef13"),
    ("Brownie com Sorvete", "Brownie quente com sorvete de creme.", "Sobremesas", 19.90, None, 4.8, "photo-1606313564200-e75d5e30476c"),
]


def _admin_password():
    password = os.environ.get("ADMIN_PASSWORD")
    if password:
        return password
    if IS_PRODUCTION:
        return None
    print(
        f"[PizzaByte] Admin de desenvolvimento: {ADMIN_EMAIL} / {DEV_ADMIN_PASSWORD} "
        "(defina ADMIN_PASSWORD para trocar)"
    )
    return DEV_ADMIN_PASSWORD


def seed():
    if not User.query.filter_by(email=ADMIN_EMAIL).first():
        password = _admin_password()
        if password:
            admin = User(name="Administrador", email=ADMIN_EMAIL, role="admin")
            admin.set_password(password)
            db.session.add(admin)
        else:
            print("[PizzaByte] Nenhum admin criado: defina ADMIN_PASSWORD em produção.")

    if Product.query.count() == 0:
        db.session.add_all(
            Product(
                name=name, description=desc, category=cat, price=price,
                old_price=old, rating=rating, image=_img(photo),
            )
            for name, desc, cat, price, old, rating, photo in PRODUCTS
        )

    db.session.commit()
