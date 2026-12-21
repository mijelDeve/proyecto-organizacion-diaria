import { expect, test } from '@playwright/test';
import { openNewTaskForm, taskButton, titleInput, unique } from './helpers';

test('eliminar una categoría conserva sus tareas', async ({ page }, testInfo) => {
  const category = unique('Viajes', testInfo);
  const title = unique('Reservar hotel', testInfo);

  await page.goto('/categorias');
  await page.getByRole('button', { name: 'Nueva categoría' }).click();
  await page.getByRole('textbox', { name: 'Nombre' }).fill(category);
  await page.getByTitle('Verde').click();
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${category}`) })).toContainText(
    'Sin tareas',
  );

  // Una tarea con esa categoría
  await page.goto('/');
  await openNewTaskForm(page);
  await titleInput(page).fill(title);
  await page.getByRole('dialog').getByLabel('Categoría').selectOption({ label: category });
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(taskButton(page, title)).toContainText(category);

  // Eliminarla avisa de que las tareas se conservan
  await page.goto('/categorias');
  await page.getByRole('button', { name: new RegExp(`^${category}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('no se elimina');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${category}`) })).toHaveCount(0);

  await page.goto('/');
  await expect(taskButton(page, title)).toBeVisible();
  await expect(taskButton(page, title)).not.toContainText(category);
});

test('el nombre de categoría es único sin distinguir mayúsculas', async ({ page }) => {
  await page.goto('/categorias');
  await page.getByRole('button', { name: 'Nueva categoría' }).click();
  await page.getByRole('textbox', { name: 'Nombre' }).fill('TRABAJO');
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(
    page.getByRole('dialog').getByText('Ya existe una categoría llamada «TRABAJO».'),
  ).toBeVisible();
});
