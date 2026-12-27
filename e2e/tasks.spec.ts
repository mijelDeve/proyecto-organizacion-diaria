import { expect, test } from '@playwright/test';
import { E2E_API_KEY } from '../playwright.config';
import {
  columnTitles,
  createTask,
  isMobile,
  openNewTaskForm,
  showColumn,
  taskButton,
  titleInput,
  todayInLima,
  unique,
} from './helpers';

test('crear con solo el título, editar, completar y eliminar', async ({ page }, testInfo) => {
  const title = unique('Comprar pan', testInfo);
  const edited = unique('Comprar pan integral', testInfo);
  await page.goto('/');

  await createTask(page, title);
  await expect(
    page
      .getByRole('region', { name: 'Hoy' })
      .getByRole('button', { name: new RegExp(`^${title}`) }),
  ).toBeVisible();

  // Editar: título y prioridad
  await taskButton(page, title).click();
  await titleInput(page).fill(edited);
  await page.getByRole('dialog').locator('label', { hasText: 'Alta' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(taskButton(page, edited)).toContainText('Alta');

  // Completar: pasa a «Completadas» y se conserva al recargar
  await page.getByRole('checkbox', { name: `Completar «${edited}»` }).click();
  await expect(
    page.getByRole('checkbox', { name: `Marcar «${edited}» como pendiente` }),
  ).toBeChecked();
  await page.reload();
  await page.getByText('Completadas').click();
  await expect(
    page.getByRole('checkbox', { name: `Marcar «${edited}» como pendiente` }),
  ).toBeChecked();

  // Desmarcar la devuelve a «Por hacer»
  await page.getByRole('checkbox', { name: `Marcar «${edited}» como pendiente` }).click();
  await expect(page.getByRole('checkbox', { name: `Completar «${edited}»` })).not.toBeChecked();

  // Eliminar pide confirmación
  await taskButton(page, edited).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('se eliminará');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(taskButton(page, edited)).toHaveCount(0);
  await page.reload();
  await expect(taskButton(page, edited)).toHaveCount(0);
});

test('añadir, marcar y quitar subtareas', async ({ page }, testInfo) => {
  const title = unique('Con subtareas', testInfo);
  await page.goto('/');
  await openNewTaskForm(page);
  await titleInput(page).fill(title);
  const newSubtask = page.getByRole('textbox', { name: 'Nueva subtarea' });
  await newSubtask.fill('Uno');
  await newSubtask.press('Enter');
  await newSubtask.fill('Dos');
  await page.getByRole('button', { name: 'Añadir subtarea' }).click();
  await newSubtask.fill('Tres'); // sin pulsar «Añadir»: también se guarda
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(taskButton(page, title)).toContainText('0/3');

  await taskButton(page, title).click();
  await page.getByRole('checkbox', { name: 'Subtarea hecha: Uno' }).click();
  await page.getByRole('button', { name: 'Quitar subtarea: Dos' }).click();
  await page.screenshot({ path: testInfo.outputPath('subtareas.png') });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/?vista=kanban');
  await expect(taskButton(page, title)).toContainText('1/2');
  await taskButton(page, title).click();
  await expect(page.getByRole('checkbox', { name: 'Subtarea hecha: Uno' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Subtarea hecha: Tres' })).not.toBeChecked();
});

test('agrupar el listado por prioridad y por categoría', async ({ page }, testInfo) => {
  const title = unique('Agrupada', testInfo);
  await page.goto('/');
  await openNewTaskForm(page);
  await titleInput(page).fill(title);
  await page.getByRole('dialog').locator('label', { hasText: 'Alta' }).click();
  await page.getByRole('dialog').getByLabel('Categoría').selectOption({ label: 'Casa' });
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const grouping = page.getByRole('navigation', { name: 'Agrupar por' });
  const inSection = (name: string) =>
    page.getByRole('region', { name, exact: true }).getByRole('button', { name: title });
  await grouping.getByRole('link', { name: 'Prioridad' }).click();
  await expect(page).toHaveURL(/agrupar=prioridad/);
  await expect(inSection('Prioridad alta')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('prioridad.png') });

  await grouping.getByRole('link', { name: 'Categoría' }).click();
  await expect(inSection('Casa')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('categoria.png') });
  await page.reload();
  await expect(inSection('Casa')).toBeVisible();
});

test('el título es obligatorio y la fecha se puede quitar', async ({ page }, testInfo) => {
  const title = unique('Sin fecha', testInfo);
  await page.goto('/');
  await openNewTaskForm(page);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByText('Escribe un título.')).toBeVisible();
  await titleInput(page).fill(title);
  await page.getByRole('dialog').locator('label', { hasText: 'Sin fecha' }).click();
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Con el filtro «Hoy» no aparece; con «Sin fecha», sí
  await expect(taskButton(page, title)).toHaveCount(0);
  await page.getByRole('link', { name: 'Sin fecha' }).click();
  await expect(taskButton(page, title)).toBeVisible();
});

test('mover en el kanban con «Mover a…» y conservar estado y orden al recargar', async ({
  page,
}, testInfo) => {
  const first = unique('Kanban uno', testInfo);
  const second = unique('Kanban dos', testInfo);
  await page.goto('/');
  await createTask(page, first);
  await createTask(page, second);

  await page.goto('/?vista=kanban');
  await page.getByRole('button', { name: `Mover «${first}» a…` }).click();
  await page.getByRole('menuitem', { name: 'En progreso' }).click();
  await showColumn(page, testInfo, 'En progreso');
  await expect.poll(() => columnTitles(page, 'En progreso')).toContain(first);

  await page.reload();
  await showColumn(page, testInfo, 'En progreso');
  expect(await columnTitles(page, 'En progreso')).toContain(first);
  await showColumn(page, testInfo, 'Por hacer');
  expect(await columnTitles(page, 'Por hacer')).not.toContain(first);

  // Un cambio en el kanban aparece en el listado
  await page.getByRole('button', { name: `Mover «${second}» a…` }).click();
  await page.getByRole('menuitem', { name: 'Hecho' }).click();
  await showColumn(page, testInfo, 'Hecho');
  await expect.poll(() => columnTitles(page, 'Hecho')).toContain(second);
  await page.goto('/');
  await page.getByText('Completadas').click();
  await expect(
    page.getByRole('checkbox', { name: `Marcar «${second}» como pendiente` }),
  ).toBeChecked();
});

test('reordenar arrastrando y conservar el orden al recargar', async ({ page }, testInfo) => {
  const a = unique('Orden A', testInfo);
  const b = unique('Orden B', testInfo);
  await page.goto('/');
  await createTask(page, a);
  await createTask(page, b); // queda encima de A

  await page.goto('/?vista=kanban');
  const before = await columnTitles(page, 'Por hacer');
  expect(before.indexOf(b)).toBeLessThan(before.indexOf(a));

  // Móvil: se arrastra desde el asa. Escritorio: desde la tarjeta.
  const source = isMobile(testInfo)
    ? page.getByRole('button', { name: `Reordenar «${b}»` })
    : taskButton(page, b);
  const from = (await source.boundingBox())!;
  const to = (await taskButton(page, a).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(from.x + from.width / 2, to.y + to.height + 20, { steps: 20 });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const titles = await columnTitles(page, 'Por hacer');
      return titles.indexOf(a) < titles.indexOf(b);
    })
    .toBe(true);
  await page.waitForLoadState('networkidle');
  await page.reload();
  const after = await columnTitles(page, 'Por hacer');
  expect(after.indexOf(a)).toBeLessThan(after.indexOf(b));
});

test('las tareas creadas por la API aparecen en ambas vistas con su origen, sin recargar', async ({
  page,
  request,
}, testInfo) => {
  const title = unique('Desde proyectos', testInfo);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tareas', level: 1 })).toBeVisible();

  const response = await request.post('/api/v1/tasks', {
    headers: { Authorization: `Bearer ${E2E_API_KEY}` },
    data: {
      externalId: `e2e-${testInfo.project.name}`,
      externalUrl: 'https://proyectos.example.com/1',
      title,
      dueDate: todayInLima(),
    },
  });
  expect(response.status()).toBe(201);

  // La página se actualiza sola al recuperar el foco
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(taskButton(page, title)).toBeVisible();
  await expect(taskButton(page, title)).toContainText('proyectos');

  await taskButton(page, title).click();
  await expect(page.getByRole('link', { name: /Abrir en proyectos/ })).toHaveAttribute(
    'href',
    'https://proyectos.example.com/1',
  );
  await page.keyboard.press('Escape');

  await page.goto('/?vista=kanban');
  expect(await columnTitles(page, 'Por hacer')).toContain(title);

  // Sin clave, 401
  expect((await request.get('/api/v1/tasks')).status()).toBe(401);
});

test('atajos de teclado N y /', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Los atajos son de escritorio');
  await page.goto('/');
  // Reintenta hasta que la página esté hidratada y el atajo registrado
  await expect(async () => {
    await page.keyboard.press('n');
    await expect(page.getByRole('dialog', { name: 'Nueva tarea' })).toBeVisible({ timeout: 1000 });
  }).toPass();
  // Mientras se escribe en un campo, los atajos no se disparan
  await titleInput(page).press('n');
  await expect(titleInput(page)).toHaveValue('n');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox', { name: 'Buscar por título' })).toBeFocused();
  await page.keyboard.type('zzz-sin-resultados');
  await expect(page).toHaveURL(/q=zzz-sin-resultados/);
  await expect(page.getByText('Ninguna tarea coincide con los filtros.')).toBeVisible();
});

test('sin desbordes horizontales', async ({ page }) => {
  for (const path of [
    '/',
    '/?vista=kanban',
    '/?fecha=todas',
    '/?agrupar=prioridad',
    '/?agrupar=categoria',
    '/categorias',
  ]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('el panel inferior se cierra deslizando hacia abajo', async ({ page }, testInfo) => {
  test.skip(!isMobile(testInfo), 'El panel inferior es de móvil');
  await page.goto('/');
  await openNewTaskForm(page);
  const dialog = page.getByRole('dialog', { name: 'Nueva tarea' });
  // Espera a que termine de entrar para medir la cabecera en su sitio
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = (await dialog.getByRole('heading', { name: 'Nueva tarea' }).boundingBox())!;
  const x = box.x + box.width + 40;
  const y = box.y + box.height / 2;

  // Un arrastre corto y lento no lo cierra: vuelve a su sitio
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y + i * 5);
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300); // deja que vuelva a su sitio

  // Un gesto rápido sí lo cierra, aunque sea corto
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 80, { steps: 2 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('un enlace del calendario abre la tarea y limpia la dirección', async ({ page, request }) => {
  const title = `Enlazada ${test.info().project.name}`;
  const response = await request.post('/api/v1/tasks', {
    headers: { Authorization: `Bearer ${E2E_API_KEY}` },
    data: { title, externalId: `enlace-${test.info().project.name}` },
  });
  const { data } = await response.json();
  await page.goto(`/?tarea=${data.id}`);
  await expect(page.getByRole('dialog').getByLabel('Título', { exact: true })).toHaveValue(title);
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/?tarea=00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('La tarea no existe o fue eliminada.')).toBeVisible();
});
