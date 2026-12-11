"""Fábrica da aplicação PizzaByte."""
from urllib.parse import quote

from flask import Flask, jsonify, redirect, request
from werkzeug.exceptions import HTTPException

from .config import DEV_SECRET_KEY, FRONTEND_DIR, IS_PRODUCTION, Config
from .extensions import db, login_manager

API_PREFIXES = ("/api/", "/auth/")


def create_app():
    # O frontend (HTML/CSS/JS) é servido na raiz: /assets/..., /cardapio.html etc.
    app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")
    app.config.from_object(Config)
    app.json.ensure_ascii = False

    if IS_PRODUCTION and app.config["SECRET_KEY"] == DEV_SECRET_KEY:
        raise RuntimeError("Defina a variável de ambiente SECRET_KEY em produção.")

    db.init_app(app)
    login_manager.init_app(app)

    from .models import User

    @login_manager.user_loader
    def load_user(user_id):
        return db.session.get(User, int(user_id))

    @login_manager.unauthorized_handler
    def unauthorized():
        # API devolve JSON 401; páginas (ex.: /admin) levam à tela de login com retorno.
        if request.path.startswith(API_PREFIXES):
            return jsonify(error="Faça login para continuar."), 401
        return redirect("/login.html?next=" + quote(request.path))

    @app.errorhandler(HTTPException)
    def http_error(err):
        if request.path.startswith(API_PREFIXES):
            return jsonify(error=err.description or err.name), err.code
        return err

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        return response

    from .routes import register_blueprints

    register_blueprints(app)

    with app.app_context():
        from .seed import seed

        db.create_all()
        seed()

    return app
