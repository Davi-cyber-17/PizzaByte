# PizzaByte

Site de pedidos de pizza: loja (HTML/CSS/JS puro) + backend Flask com API, login e painel admin.

O frontend funciona de dois jeitos, detectados automaticamente:

- **Com o backend** (`python run.py`): produtos, login, pedidos e painel `/admin` usam o servidor e o banco SQLite. Os preços são sempre recalculados no servidor.
- **Sem o backend** (abrindo os HTML ou numa hospedagem estática): modo demonstração. Usa o cardápio local, o login é só de mostra e os pedidos ficam salvos no navegador.

## Estrutura

```
pizzabyte/
├── frontend/
│   ├── index.html            # home: cardápio, ofertas e "Monte sua Pizza"
│   ├── cardapio.html, ofertas.html, montar-pizza.html, carrinho.html, checkout.html,
│   │   login.html, cadastro.html, minha-conta.html, sobre.html, contato.html
│   └── assets/
│       ├── css/style.css
│       └── js/               # carregados nesta ordem em todas as páginas:
│           ├── core.js       #   estado do carrinho, helpers, api(), toast, modal
│           ├── products.js   #   listagem, busca, categorias, ofertas
│           ├── builder.js    #   Monte sua Pizza (1 a 4 sabores)
│           ├── cart.js       #   carrinho, checkout e envio do pedido
│           ├── auth.js       #   login, cadastro e sessão
│           ├── main.js       #   inicialização, minha conta e contato
│           └── admin.js      # painel administrativo (só em /admin)
└── backend/
    ├── run.py
    ├── requirements.txt
    └── app/
        ├── __init__.py       # create_app()
        ├── config.py         # SECRET_KEY, DATABASE_URL, cookies
        ├── pricing.py        # frete e preço da pizza montada (fonte oficial)
        ├── models.py         # User, Product, Order, OrderItem
        ├── seed.py           # admin e cardápio iniciais
        ├── routes/           # pages, auth, api, admin, decorators, helpers
        └── templates/admin.html
```

> As opções do "Monte sua Pizza" e o frete existem em `backend/app/pricing.py` (oficial) e
> em `appConfig` no `core.js` (cópia usada no modo demonstração). Com o backend ligado, o
> frontend usa os valores do servidor (`/api/config`). Se mudar um, mude o outro.

## Como rodar

```bash
cd backend
pip install -r requirements.txt
python run.py          # http://localhost:5000
```

Em desenvolvimento é criado o admin `admin@pizzabyte.com` / `Admin@123` (aparece no terminal). Entre em `/login.html` e abra `/admin`.
O banco agora é `instance/pizzabyte.db`; o antigo `sabores.db` pode ser apagado.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `PIZZABYTE_ENV=production` | Exige `SECRET_KEY`, só cria admin com `ADMIN_PASSWORD` e marca o cookie como `Secure` (precisa de HTTPS) |
| `SECRET_KEY` | Chave das sessões (obrigatória em produção) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Admin inicial |
| `DATABASE_URL` | Outro banco (padrão: SQLite local) |
| `FLASK_DEBUG=1` | Liga o modo debug (nunca em produção) |
| `HOST` / `PORT` | Endereço do servidor (padrão `127.0.0.1:5000`) |
