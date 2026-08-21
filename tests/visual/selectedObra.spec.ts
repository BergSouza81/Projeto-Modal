import { expect, test } from '@playwright/test';

test('obra selecionada funciona como filtro com default todas', async ({ page }) => {
  await page.goto('/');

  const obraSelect = page.getByLabel(/obra selecionada/i);
  await expect(obraSelect).toHaveValue('Todas');

  const optionValues = await obraSelect.locator('option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value));
  const selectedOption = optionValues.find(value => value && value !== 'Todas');

  expect(selectedOption).toBeTruthy();

  await obraSelect.selectOption(selectedOption as string);
  await expect(obraSelect).toHaveValue(selectedOption as string);
});