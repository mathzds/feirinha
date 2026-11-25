CREATE TABLE orders (
  id             uuid PRIMARY KEY DEFAULT uuidv7(),
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'cancelled')),
  customer_name  text NOT NULL,
  customer_email text NOT NULL,
  total_cents    integer NOT NULL CHECK (total_cents >= 0),
  currency       char(3) NOT NULL DEFAULT 'BRL',
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Nome e preço são copiados do catálogo no momento da compra.
-- O preço do produto pode mudar depois; o do pedido não.
CREATE TABLE order_items (
  order_id         uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id       text NOT NULL,
  product_name     text NOT NULL,
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  quantity         integer NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, product_id)
);
