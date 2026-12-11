"""Autenticação: login, cadastro e logout."""
from flask import Blueprint, jsonify
from flask_login import login_user, logout_user
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..models import User
from .helpers import EMAIL_RE, bad_request, json_body, text

auth_bp = Blueprint("auth", __name__)

MIN_PASSWORD_LENGTH = 6
MAX_PASSWORD_LENGTH = 128


@auth_bp.route("/login", methods=["POST"])
def login():
    data = json_body()
    if data is None:
        return bad_request("Envie os dados em JSON.")

    email = text(data.get("email"), 160).lower()
    password = data.get("password")
    user = User.query.filter_by(email=email).first() if email else None
    if not user or not isinstance(password, str) or not user.check_password(password):
        return bad_request("E-mail ou senha inválidos.", 401)

    login_user(user)
    return jsonify(ok=True, user=user.to_dict())


@auth_bp.route("/register", methods=["POST"])
def register():
    data = json_body()
    if data is None:
        return bad_request("Envie os dados em JSON.")

    name = text(data.get("name"), 120)
    email = text(data.get("email"), 160).lower()
    phone = text(data.get("phone"), 30)
    password = data.get("password")

    if not name:
        return bad_request("Informe seu nome.")
    if not EMAIL_RE.match(email):
        return bad_request("Informe um e-mail válido.")
    if (
        not isinstance(password, str)
        or not MIN_PASSWORD_LENGTH <= len(password) <= MAX_PASSWORD_LENGTH
    ):
        return bad_request(f"A senha deve ter de {MIN_PASSWORD_LENGTH} a {MAX_PASSWORD_LENGTH} caracteres.")
    if User.query.filter_by(email=email).first():
        return bad_request("Este e-mail já está cadastrado.", 409)

    user = User(name=name, email=email, phone=phone or None)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:  # duas requisições simultâneas com o mesmo e-mail
        db.session.rollback()
        return bad_request("Este e-mail já está cadastrado.", 409)

    login_user(user)
    return jsonify(ok=True, user=user.to_dict())


@auth_bp.route("/logout", methods=["POST"])
def logout():
    logout_user()
    return jsonify(ok=True)
