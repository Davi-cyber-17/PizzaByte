"""Registro dos blueprints da aplicação."""
from .admin import admin_bp
from .api import api_bp
from .auth import auth_bp
from .pages import pages_bp


def register_blueprints(app):
    app.register_blueprint(pages_bp)
    app.register_blueprint(auth_bp, url_prefix="/auth")
    app.register_blueprint(api_bp, url_prefix="/api")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
