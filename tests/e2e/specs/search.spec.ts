import { expect, test } from '@playwright/test';

test('autocomplete do cabeçalho leva direto ao produto', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('combobox', { name: 'Buscar produtos' }).fill('caf');
  await page.getByRole('option', { name: 'Café especial torra média' }).click();

  await expect(page).toHaveURL(/\/produto\/cafe-torra-media$/);
  await expect(page.getByRole('heading', { name: 'Café especial torra média' })).toBeVisible();
});

test('busca pelo texto, sem acento', async ({ page }) => {
  await page.goto('/');

  const box = page.getByRole('combobox', { name: 'Buscar produtos' });
  await box.fill('geleia jabuticaba');
  await box.press('Enter');

  await expect(page).toHaveURL(/\/busca\?q=geleia\+jabuticaba$/);
  await expect(
    page.getByRole('heading', { name: 'Resultados para “geleia jabuticaba”' }),
  ).toBeVisible();
  await expect(page.getByRole('article', { name: 'Geleia de jabuticaba' })).toBeVisible();
});

test('filtra por categoria e preço sem perder as outras opções de categoria', async ({ page }) => {
  await page.goto('/busca');
  await expect(page.getByTestId('search-total')).toHaveText('12 produtos');

  const filters = page.getByRole('complementary', { name: 'Filtros' });
  await filters.getByRole('link', { name: /Mercearia/ }).click();

  await expect(page).toHaveURL(/category=mercearia/);
  await expect(page.getByTestId('search-total')).toHaveText('5 produtos');
  // Faceta disjuntiva: dá para somar outra categoria sem desmarcar a primeira.
  await expect(filters.getByRole('link', { name: /Laticínios/ })).toBeVisible();

  await filters.getByRole('link', { name: /Até R\$ 20/ }).click();

  await expect(page.getByTestId('search-total')).toHaveText('3 produtos');
});
