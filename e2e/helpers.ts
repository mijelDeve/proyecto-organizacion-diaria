import { expect, type Page, type TestInfo } from '@playwright/test';

export const isMobile = (testInfo: TestInfo) => testInfo.project.name === 'movil';

/** Título único por proyecto: ambos proyectos comparten la base de datos de e2e. */
export const unique = (title: string, testInfo: TestInfo) => `${title} · ${testInfo.project.name}`;

export const titleInput = (page: Page) =>
  page.getByRole('textbox', { name: 'Título', exact: true });

/** Botón que abre una tarea (su nombre accesible empieza por el título). */
export const taskButton = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`^${escapeRegExp(title)}`) });

export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function openNewTaskForm(page: Page) {
  // Móvil: «+» de la barra inferior. Escritorio: «Nueva tarea» de la cabecera.
  await page
    .getByRole('button', { name: /^Nueva tarea/ })
    .first()
    .click();
  await expect(titleInput(page)).toBeVisible();
}

export async function createTask(page: Page, title: string) {
  await openNewTaskForm(page);
  await titleInput(page).fill(title);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(taskButton(page, title)).toBeVisible();
}

/** Día de hoy en Lima, como `YYYY-MM-DD`. */
export function todayInLima(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}

/** Títulos de una columna del kanban, en orden. */
export async function columnTitles(page: Page, column: string) {
  return page
    .locator(`section[aria-label^="${column}"] button[aria-label^="Reordenar"]`)
    .evaluateAll((handles) =>
      handles.map((h) => (h.getAttribute('aria-label') ?? '').replace(/^Reordenar «|»$/g, '')),
    );
}

/** En móvil el kanban muestra una sola columna: se elige con el selector. */
export async function showColumn(page: Page, testInfo: TestInfo, column: string) {
  if (isMobile(testInfo)) {
    await page
      .getByRole('group', { name: 'Columna visible' })
      .getByRole('button', { name: new RegExp(`^${column}`) })
      .click();
  }
}
