"""Páginas HTML: a loja (arquivos estáticos do frontend) e o painel admin (template)."""
from flask import Blueprint, current_app, render_template
from flask_login import current_user, login_required

pages_bp = Blueprint("main", __name__)


@pages_bp.route("/")
def home():
    return current_app.send_static_file("index.html")


@pages_bp.route("/admin")
@login_required  # visitante anônimo é levado a /login.html?next=/admin
def admin():
    if current_user.role != "admin":
        return "Acesso negado", 403
    return render_template("admin.html")
