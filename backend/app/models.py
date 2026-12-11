"""Modelos do banco de dados."""
from datetime import datetime, timedelta, timezone

from flask_login import UserMixin
from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db

DATE_FORMAT = "%d/%m/%Y %H:%M"
BRAZIL_TZ = timezone(timedelta(hours=-3))  # Brasília (sem horário de verão desde 2019)


def utcnow():
    return datetime.now(timezone.utc)


def format_date(value):
    """Datas são gravadas em UTC; aqui são exibidas no horário de Brasília."""
    if value is None:
        return ""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(BRAZIL_TZ).strftime(DATE_FORMAT)


class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False)
    phone = db.Column(db.String(30))
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), default="customer")
    points = db.Column(db.Integer, default=0)
    orders = db.relationship("Order", backref="user", lazy=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self, with_phone=False):
        data = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "points": self.points,
        }
        if with_phone:
            data["phone"] = self.phone
        return data


class Product(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(40), nullable=False)
    price = db.Column(db.Float, nullable=False)
    old_price = db.Column(db.Float)
    image = db.Column(db.String(500))
    rating = db.Column(db.Float, default=5)
    active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "category": self.category,
            "price": self.price,
            "old_price": self.old_price,
            "image": self.image,
            "rating": self.rating,
        }


class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    status = db.Column(db.String(30), default="Recebido")
    total = db.Column(db.Float, nullable=False)
    payment = db.Column(db.String(30))
    delivery_type = db.Column(db.String(20))
    address = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow)
    items = db.relationship("OrderItem", backref="order", cascade="all, delete-orphan")

    def to_dict(self):
        """Visão do cliente (inclui os itens)."""
        return {
            "id": self.id,
            "status": self.status,
            "total": self.total,
            "payment": self.payment,
            "delivery_type": self.delivery_type,
            "created_at": format_date(self.created_at),
            "items": [item.to_dict() for item in self.items],
        }

    def to_admin_dict(self):
        """Visão do painel administrativo (inclui o cliente, sem os itens)."""
        return {
            "id": self.id,
            "customer": self.user.name if self.user else "Cliente",
            "total": self.total,
            "status": self.status,
            "payment": self.payment,
            "delivery_type": self.delivery_type,
            "address": self.address or "",
            "created_at": format_date(self.created_at),
        }


class OrderItem(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("order.id"))
    product_id = db.Column(db.Integer, db.ForeignKey("product.id"), nullable=True)
    name = db.Column(db.String(160))
    quantity = db.Column(db.Integer, default=1)
    unit_price = db.Column(db.Float, nullable=False)
    details = db.Column(db.Text)

    def to_dict(self):
        return {
            "product_id": self.product_id,
            "name": self.name,
            "quantity": self.quantity,
            "unit_price": self.unit_price,
            "details": self.details,
        }
