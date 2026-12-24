import { expect, test, type Page } from '@playwright/test';
import { escapeRegExp, todayInLima, unique } from './helpers';

/** «miércoles 23»: como se nombra un día en la cuadrícula semanal. */
function todayLabel(): string {
  const weekday = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    timeZone: 'America/Lima',
  }).format(new Date());
  return `${weekday} ${Number(todayInLima().slice(8))}`;
}

async function openNewHabitForm(page: Page) {
  // Móvil: «+» de la barra inferior. Escritorio: «Nuevo hábito» de la cabecera.
  await page
    .getByRole('button', { name: /^Nuevo hábito/ })
    .first()
    .click();
  await expect(page.getByRole('textbox', { name: 'Nombre' })).toBeVisible();
}

test('crear, marcar, ver la semana, pausar y eliminar un hábito', async ({ page }, testInfo) => {
  const name = unique('Leer', testInfo);
  await page.goto('/habitos');

  // Se crea solo con el nombre: por defecto toca todos los días
  await openNewHabitForm(page);
  await page.getByRole('textbox', { name: 'Nombre' }).fill(name);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Hoy: se marca y sigue marcado al recargar
  await page.getByRole('checkbox', { name: `Marcar «${name}» como hecho hoy` }).click();
  await expect(page.getByRole('checkbox', { name: `Desmarcar «${name}» de hoy` })).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: `Desmarcar «${name}» de hoy` })).toBeChecked();

  // La cuadrícula semanal refleja el mismo día
  const cell = page.getByRole('button', { name: `${name}, ${todayLabel()}`, exact: true });
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  // Y desde la cuadrícula se desmarca
  await cell.click();
  await expect(cell).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.getByRole('checkbox', { name: `Marcar «${name}» como hecho hoy` }),
  ).not.toBeChecked();

  // Semana anterior: antes de crearse no toca, y se vuelve a la actual
  await page.getByRole('link', { name: 'Semana anterior' }).click();
  await expect(page).toHaveURL(/\/habitos\?semana=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText(`${name}, lunes`, { exact: false }).first()).toContainText('no toca');
  await page.getByRole('link', { name: 'Esta semana' }).click();
  await expect(page).toHaveURL(/\/habitos$/);

  // Pausar lo saca de hoy y lo deja en «Pausados»
  await page
    .getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: new RegExp(escapeRegExp(name)) })).toHaveCount(0);
  await page.getByText(/^Pausados/).click();
  await page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) }).click();

  // Eliminar pide confirmación y avisa del historial
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('historial');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(
    page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) }),
  ).toHaveCount(0);
});

test('el nombre es obligatorio y hace falta al menos un día', async ({ page }) => {
  await page.goto('/habitos');
  await openNewHabitForm(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(dialog.getByText('Escribe un nombre.')).toBeVisible();

  await dialog.getByRole('textbox', { name: 'Nombre' }).fill('Meditar');
  for (const day of ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']) {
    await dialog.getByRole('checkbox', { name: day, exact: true }).uncheck();
  }
  await dialog.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(dialog.getByText('Elige al menos un día.')).toBeVisible();
});

test('la barra inferior y la cabecera llevan a Hábitos', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Hábitos' })
    .click();
  await expect(page).toHaveURL(/\/habitos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hábitos' })).toBeVisible();
});

test('el progreso muestra el cumplimiento y el historial de cada hábito', async ({
  page,
}, testInfo) => {
  const name = unique('Caminar', testInfo);
  await page.goto('/habitos');
  await openNewHabitForm(page);
  await page.getByRole('textbox', { name: 'Nombre' }).fill(name);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await page.getByRole('checkbox', { name: `Marcar «${name}» como hecho hoy` }).click();
  await expect(page.getByRole('checkbox', { name: `Desmarcar «${name}» de hoy` })).toBeChecked();

  await page.getByRole('link', { name: 'Progreso' }).click();
  await expect(page).toHaveURL(/\/habitos\/progreso$/);
  await expect(page.getByRole('heading', { name: 'Cumplimiento' })).toBeVisible();
  const card = page.getByRole('article', { name });
  await expect(card).toContainText('1 de 1');
  await expect(card).toContainText('Racha actual: 1 día seguido');
  await expect(card.getByRole('img')).toHaveAccessibleName(/1 de 1 días hechos/);

  // Cambiar el periodo y volver a marcar
  await page.getByRole('link', { name: '12 meses' }).click();
  await expect(page).toHaveURL(/rango=365/);
  await expect(page.getByRole('link', { name: '12 meses' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Seguimiento' }).click();
  await expect(page).toHaveURL(/\/habitos$/);
});
