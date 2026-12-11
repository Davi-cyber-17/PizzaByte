"""Decoradores de acesso."""
from functools import wraps

from flask import jsonify
from flask_login import current_user, login_required


def admin_required(view):
    """Exige usuário autenticado com papel 'admin'. Responde 403 em JSON caso contrário."""

    @wraps(view)
    @login_required
    def wrapper(*args, **kwargs):
        if current_user.role != "admin":
            return jsonify(error="Acesso negado"), 403
        return view(*args, **kwargs)

    return wrapper
