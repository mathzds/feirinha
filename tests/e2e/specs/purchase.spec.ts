import { expect, test } from '@playwright/test';

test('cliente compra dois produtos do início ao fim', async ({ page }) => {
  await page.goto('/');

  const queijo = page.getByRole('article', { name: 'Queijo Minas meia cura' });
  await queijo.getByRole('button', { name: /adicionar/i }).click();
  await queijo.getByRole('button', { name: /adicionar/i }).click();
  await page
    .getByRole('article', { name: 'Mel silvestre' })
    .getByRole('button', { name: /adicionar/i })
    .click();

  await expect(page.getByTestId('cart-count')).toHaveText('3');

  await page.getByRole('link', { name: /carrinho/i }).click();
  await expect(page.getByRole('heading', { name: 'Carrinho' })).toBeVisible();
  // 2 × R$ 42,00 + R$ 35,00
  await expect(page.getByTestId('cart-subtotal')).toHaveText(/119,00/);

  await page.getByRole('link', { name: 'Finalizar compra' }).click();
  await page.getByLabel('Nome').fill('Maria Teste');
  await page.getByLabel('E-mail').fill('maria@example.com');
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();

  await expect(page.getByRole('heading', { name: 'Pedido confirmado' })).toBeVisible();
  await expect(page).toHaveURL(/\/pedido\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId('order-total')).toHaveText(/119,00/);
  // O carrinho é limpo depois do pedido criado.
  await expect(page.getByTestId('cart-count')).toHaveCount(0);
});

test('checkout mostra erro de validação sem perder o carrinho', async ({ page }) => {
  await page.goto('/produto/cafe-torra-media');
  await page.getByRole('button', { name: /adicionar/i }).click();

  await page.goto('/checkout');
  await page.getByLabel('Nome').fill('M');
  await page.getByLabel('E-mail').fill('nao-e-email');
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();

  // Filtra pelo texto: o Next também injeta um role="alert" (o route announcer).
  await expect(page.getByRole('alert').filter({ hasText: 'Confira os campos' })).toBeVisible();
  await expect(page.getByLabel('E-mail')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});

test('página de produto mostra os atributos da categoria', async ({ page }) => {
  await page.goto('/produto/queijo-minas-meia-cura');

  const attributes = page.getByRole('list', { name: 'Características' });
  await expect(attributes).toContainText('Leite cru');
  await expect(attributes).toContainText('Maturado por 22 dias');
});

test.describe('páginas inexistentes respondem 404 de verdade', () => {
  test('produto', async ({ page }) => {
    const res = await page.goto('/produto/nao-existe');

    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Não encontramos essa página' })).toBeVisible();
  });

  test('pedido com id válido que não existe', async ({ page }) => {
    const res = await page.goto('/pedido/00000000-0000-7000-8000-000000000000');

    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Não encontramos essa página' })).toBeVisible();
  });

  test('pedido com id malformado', async ({ page }) => {
    const res = await page.goto('/pedido/abc');

    expect(res?.status()).toBe(404);
  });
});
