"""Funções de apoio para validar entradas das rotas."""
import re

from flask import jsonify, request

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def json_body():
    """Corpo JSON como dict, ou None se o corpo estiver ausente/inválido."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


def bad_request(message, status=400):
    return jsonify(ok=False, error=message), status


def text(value, max_len, default=""):
    """Converte para string sem espaços nas pontas e limita o tamanho."""
    if value is None:
        return default
    return str(value).strip()[:max_len]


def parse_price(value, field, allow_empty=False):
    """Converte para float >= 0 (aceita vírgula decimal). Devolve None se vazio e permitido."""
    if value is None or (isinstance(value, str) and not value.strip()):
        if allow_empty:
            return None
        raise ValueError(f"Informe o campo '{field}'.")
    try:
        number = float(str(value).replace(",", "."))
    except ValueError:
        raise ValueError(f"Valor inválido em '{field}'.") from None
    if number != number or number in (float("inf"), float("-inf")):
        raise ValueError(f"Valor inválido em '{field}'.")
    if number < 0 or number > 100000:
        raise ValueError(f"Valor fora do limite em '{field}'.")
    return round(number, 2)
