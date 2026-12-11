"""Regras de preço calculadas no servidor (o navegador nunca decide valores).

As opções do "Monte sua Pizza" abaixo são a fonte oficial: o frontend as recebe em
/api/config e só usa uma cópia local quando roda sem backend (mantenha-as em sincronia
com `defaultOpts` em frontend/assets/js/builder.js).
"""

DELIVERY_FEE = 7.90
FREE_SHIPPING_MIN = 80.00  # entrega grátis a partir deste subtotal
DELIVERY_TYPES = ("Entrega", "Retirada na loja")
PAYMENTS = ("Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro")
MAX_QUANTITY = 50

BUILDER_OPTIONS = {
    "size": [["Pequena", 34.9], ["Média", 42.9], ["Grande", 49.9], ["Família", 59.9]],
    "dough": [["Tradicional", 0], ["Fina", 2], ["Pan", 5]],
    "edge": [["Tradicional", 0], ["Catupiry", 7], ["Cheddar", 7], ["Chocolate", 9]],
    "sauce": [["Tradicional", 0], ["Especial da casa", 2], ["Picante", 2]],
    "flavors": [["Calabresa", 0], ["Margherita", 0], ["Frango cremoso", 2], ["Portuguesa", 2]],
    "extras": [
        ["Bacon", 5], ["Calabresa", 5], ["Queijo", 4], ["Frango", 5],
        ["Catupiry", 5], ["Cebola", 2], ["Tomate", 2], ["Milho", 2],
    ],
}
MAX_FLAVORS_BY_SIZE = {"Pequena": 2, "Média": 2, "Grande": 3, "Família": 4}


def delivery_fee(subtotal, delivery_type):
    """Taxa de entrega: zero na retirada, no carrinho vazio e acima do valor mínimo."""
    if delivery_type != "Entrega" or subtotal <= 0 or subtotal >= FREE_SHIPPING_MIN:
        return 0.0
    return DELIVERY_FEE


def _lookup(group, name):
    for option_name, price in BUILDER_OPTIONS[group]:
        if option_name == name:
            return price
    raise ValueError(f"Opção inválida em '{group}': {name!r}")


def price_custom(custom):
    """Valida uma pizza personalizada e devolve (preço, descrição)."""
    if not isinstance(custom, dict):
        raise ValueError("Pizza personalizada inválida.")

    flavors = custom.get("flavors")
    extras = custom.get("extras", [])
    if not isinstance(flavors, list) or not isinstance(extras, list):
        raise ValueError("Pizza personalizada inválida.")
    fields = [custom.get(k) for k in ("size", "dough", "edge", "sauce")]
    if not all(isinstance(x, str) for x in fields + flavors + extras):
        raise ValueError("Pizza personalizada inválida.")
    if len(set(extras)) != len(extras) or len(set(flavors)) != len(flavors):
        raise ValueError("Pizza personalizada inválida: itens repetidos.")

    size = custom.get("size")
    max_flavors = MAX_FLAVORS_BY_SIZE.get(size)
    if max_flavors is None:
        raise ValueError(f"Tamanho inválido: {size!r}")
    if not 1 <= len(flavors) <= max_flavors:
        raise ValueError(f"A pizza {size} aceita de 1 a {max_flavors} sabores.")

    price = _lookup("size", size)
    price += _lookup("dough", custom.get("dough"))
    price += _lookup("edge", custom.get("edge"))
    price += _lookup("sauce", custom.get("sauce"))
    price += max(_lookup("flavors", f) for f in flavors)  # o sabor mais caro define o adicional
    price += sum(_lookup("extras", e) for e in extras)

    fraction = {1: "", 2: "½ ", 3: "⅓ ", 4: "¼ "}[len(flavors)]
    flavor_text = " + ".join(fraction + f for f in flavors)
    details = (
        f"{size}, massa {custom['dough']}, borda {custom['edge']}, molho {custom['sauce']}; "
        f"{'sabores (partes iguais)' if len(flavors) > 1 else 'sabor'}: {flavor_text}; "
        f"adicionais: {', '.join(extras) if extras else 'nenhum'}"
    )
    return round(price, 2), details
