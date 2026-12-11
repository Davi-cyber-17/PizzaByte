"""Configuração da aplicação. Valores podem ser sobrescritos por variáveis de ambiente.

Em produção (PIZZABYTE_ENV=production) é obrigatório definir SECRET_KEY e ADMIN_PASSWORD.
"""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parents[1] / "frontend"

IS_PRODUCTION = os.environ.get("PIZZABYTE_ENV", "development").lower() == "production"
DEV_SECRET_KEY = "pizzabyte-dev-key-only-for-local-use"


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", DEV_SECRET_KEY)
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///pizzabyte.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = IS_PRODUCTION
    MAX_CONTENT_LENGTH = 1024 * 1024  # 1 MB por requisição
