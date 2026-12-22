import { DESKTOP, openStage, PHONE } from './stage.mjs'
import { accounts, BASE } from './target.mjs'

/** The demo, step by step, on the real app. Every action below is one the system really performs. */
const photo = (name) => `demo/photos/${name}.jpg`

export const BACKHOE = {
  title: 'Demo · Retroexcavadora Case 580 Super L 1998',
  category: 'Retroexcavadora',
  brand: 'Case',
  model: '580 Super L',
  year: '1998',
  department: 'Antioquia',
  city: 'Medellín',
  usage: [/Horas de trabajo/, '6.218'],
  price: '128.000.000',
  defects: 'Fuga leve en un cilindro del balde',
  description:
    'Publicación de demostración: no está en venta. Se usó en obra liviana durante el último año. Incluye balde de carga y brazo excavador.',
  photos: [
    ['Vista general en diagonal', 'retro-diagonal'],
    ['Perfil', 'retro-perfil'],
    ['Trasera', 'retro-trasera'],
    ['Cabina del operador', 'retro-cabina'],
    ['Horómetro', 'retro-horometro-lejos'],
    ['Tren de rodaje o llantas', 'retro-llantas'],
  ],
}
export const PICKUP = {
  title: 'Demo · Camioneta Toyota Hilux doble cabina 2021',
  category: 'Camioneta',
  brand: 'Toyota',
  model: 'Hilux',
  year: '2021',
  department: 'Cundinamarca',
  city: 'Chía',
  usage: [/Kilometraje/, '48.500'],
  price: '146.000.000',
  defects: 'Rayón en la puerta trasera derecha',
  description:
    'Publicación de demostración: no está en venta. Camioneta doble cabina de trabajo, con revisiones al día.',
  photos: [
    ['Frente en diagonal', 'camioneta-diagonal'],
    ['Lado izquierdo', 'camioneta-izquierdo'],
    ['Lado derecho', 'camioneta-derecho'],
    ['Trasera en diagonal', 'camioneta-trasera'],
    ['Interior delantero', 'camioneta-interior'],
    ['Tablero y kilometraje', 'camioneta-tablero'],
  ],
}
const CORRECTION = 'No se leen las horas. Acercate y volvé a sacar la foto.'

export const main = (stage) => stage.page.locator('main')
export const button = (stage, name) =>
  main(stage).getByRole('button', { name, exact: typeof name === 'string' })
export const visible = (locator) => locator.filter({ visible: true })
const settled = async (stage) => {
  await visible(stage.page.getByTestId('save-state'))
    .and(stage.page.locator('[data-status="saved"]'))
    .waitFor()
}
export const go = (stage, path) => stage.page.goto(`${BASE}${path}`)

export async function ownerSignIn(stage, next = '') {
  const { owner } = accounts()
  const { page } = stage
  if (!page.url().includes('/cuenta/ingresar')) await go(stage, `/cuenta/ingresar${next}`)
  await stage.type(page.getByLabel('Correo'), owner.email, { delay: 22 })
  await stage.type(page.getByLabel(/^Contraseña/), owner.password, { delay: 22 })
  await stage.tap(button(stage, 'Ingresar'), { after: 0 })
  await page.waitForURL((url) => !url.pathname.includes('ingresar'))
}
export async function staffSignIn(stage) {
  const { staff, code } = accounts()
  const { page } = stage
  await go(stage, '/admin/ingresar')
  await stage.pause(700)
  await stage.type(page.getByLabel('Correo'), staff.email, { delay: 26 })
  await stage.type(page.getByLabel('Contraseña'), staff.password, { delay: 26 })
  await stage.tap(button(stage, 'Ingresar'), { after: 0 })
  await page.waitForURL(/verificacion/)
  const input = page.getByLabel(/Código de 6 números/)
  await input.waitFor()
  await input.evaluate((node) => node.style.setProperty('-webkit-text-security', 'disc')) // never on camera
  await stage.pause(700)
  await stage.mark('code', input)
  await stage.type(input, code(), { delay: 110 })
  await stage.tap(button(stage, 'Verificar'), { after: 0 })
  await page.getByTestId('staff-area').waitFor()
  await stage.pause(1200)
}

export async function pickPhoto(stage, slot, file, trigger) {
  const { page } = stage
  const chooser = page.waitForEvent('filechooser')
  await stage.tap(trigger, { after: 0 })
  await (await chooser).setFiles(photo(file))
  await page
    .getByText(/^Foto guardada\.|La foto quedó guardada/)
    .filter({ visible: true })
    .waitFor()
}
export const goToSlot = async (stage, slot) => {
  const { page } = stage
  await stage.page.getByRole('button', { name: new RegExp(`^${slot}`) }).click()
  await page.locator('#slot-title', { hasText: slot }).waitFor()
}

export async function startListing(stage, item) {
  const { page } = stage
  await stage.tap(page.getByRole('radio', { name: item.category, exact: true }), { after: 700 })
  await stage.tap(button(stage, 'Empezar'), { after: 0 })
  await page.waitForURL(/publicaciones\/[0-9a-f-]{36}/)
  await page.getByLabel(/^Marca/).waitFor()
}
export async function fillData(stage, item) {
  const { page } = stage
  await stage.type(page.getByLabel(/^Marca/), item.brand, { delay: 90 })
  await stage.type(page.getByLabel(/^Modelo/), item.model, { delay: 70 })
  await stage.type(page.getByLabel(/^Año/), item.year, { delay: 90 })
  await stage.choose(page.getByLabel(/Departamento/), item.department)
  await stage.type(page.getByLabel(/Municipio o ciudad/), item.city, { delay: 60 })
  if (item.category === 'Camioneta') {
    await page.getByLabel(/Transmisión/).selectOption('automatic')
    await page.getByLabel(/Combustible/).selectOption('diesel')
  }
  await settled(stage)
  await stage.mark('saved', visible(page.getByTestId('save-state')))
}
export async function fillState(stage, item) {
  const { page } = stage
  await stage.tap(page.getByRole('radio', { name: 'Funciona, con detalles' }), { after: 200 })
  await stage.tap(page.getByRole('radio', { name: 'Bueno' }), { after: 200 })
  await stage.type(page.getByLabel(item.usage[0]), item.usage[1], { delay: 80 })
  await stage.type(page.getByLabel(/Defectos que conocés/), item.defects, { delay: 28 })
  await settled(stage)
}
export async function fillPrice(stage, item) {
  const { page } = stage
  await stage.type(page.getByLabel(/Precio que pedís/), item.price, { delay: 60 })
  await stage.tap(page.getByRole('checkbox', { name: /Mostrar el precio/ }), { after: 200 })
  await stage.type(page.getByLabel(/^Título/), item.title, { delay: 18 })
  await page.getByLabel(/^Descripción/).fill(item.description)
  await stage.show(page.getByLabel(/^Descripción/))
  await settled(stage)
  await stage.pause(600)
}
export async function submit(stage) {
  const { page } = stage
  await stage.tap(page.getByRole('checkbox', { name: /Soy el propietario/ }), { after: 300 })
  await stage.tap(button(stage, /^(Enviar a revisión|Volver a enviar)$/), { after: 0 })
  await page.getByTestId('submission-confirmation').waitFor()
}
export const next = (stage) => stage.tap(button(stage, /^Continuar$/), { after: 900 })

/** The vehicle of the demo: same path as any other listing, without filming. */
export async function prepare(options) {
  const phone = await openStage(PHONE, {})
  await ownerSignIn(phone)
  await go(phone, '/cuenta/publicaciones/nueva')
  await startListing(phone, PICKUP)
  await fillData(phone, PICKUP)
  await next(phone)
  await fillState(phone, PICKUP)
  await next(phone)
  for (const [slot, file] of PICKUP.photos) {
    await goToSlot(phone, slot)
    await pickPhoto(phone, slot, file, button(phone, 'Elegir una foto'))
  }
  await next(phone)
  await fillPrice(phone, PICKUP)
  await next(phone)
  await submit(phone)
  await phone.close()
  const desk = await openStage(DESKTOP, options.film ? { pace: 0 } : {})
  await staffSignIn(desk)
  await openInQueue(desk, PICKUP)
  await publish(desk)
  await desk.close()
}

/** 1 · Vender, from a phone. */
export async function sell(options) {
  const stage = await openStage(PHONE, options)
  const { page } = stage
  await go(stage, '/')
  await stage.pause(1500)
  await stage.shot('01-portada')
  await go(stage, '/')
  await stage.pause(1200)
  await stage.clip('v-portada', async () => {
    await stage.pause(900)
    await stage.tap(main(stage).getByRole('link', { name: 'Quiero vender' }).first(), {
      after: 1300,
    })
    await page.waitForURL(/\/vender/)
    await stage.tap(main(stage).getByRole('link', { name: 'Empezar publicación guiada' }), {
      after: 0,
    })
    await page.waitForURL(/cuenta/)
    await stage.pause(900)
  })
  await stage.clip('v-ingreso', async () => {
    await ownerSignIn(stage)
    await stage.pause(900)
  })
  await go(stage, '/cuenta')
  await page.getByTestId('listing-state').first().waitFor()
  await stage.shot('02-portal')
  await go(stage, '/vender')
  await stage.shot('03-vender')
  await go(stage, '/cuenta/publicaciones/nueva')
  await stage.shot('04-que-vendes')
  await stage.clip('v-tipo', () => startListing(stage, BACKHOE))
  await stage.clip('v-datos', async () => {
    await fillData(stage, BACKHOE)
    await stage.pause(900)
  })
  await stage.shot('05-datos')
  await stage.clip('v-estado', async () => {
    await next(stage)
    await fillState(stage, BACKHOE)
    await stage.pause(500)
  })
  await stage.shot('06-estado')
  await next(stage)
  await stage.shot('07-fotos-guia')
  await stage.clip('v-guia', async () => {
    await stage.show(page.locator('#slot-title'), 0.2)
    await stage.pause(900)
    const figure = page.getByTestId('photo-slot').locator('figure')
    await stage.show(figure, 0.45)
    await stage.mark('guide', figure)
    await stage.pause(2200)
    await pickPhoto(stage, '', 'retro-diagonal-oscura', button(stage, 'Tomar foto'))
    const advice = page.getByTestId('advice')
    await stage.show(advice, 0.6)
    await stage.pause(300)
    await stage.mark('advice', advice)
    await stage.pause(2600)
  })
  await stage.shot('08-aviso-de-calidad')
  await stage.clip('v-mejor', async () => {
    await stage.show(page.getByTestId('advice'), 0.6)
    await stage.pause(500)
    const old = await page.getByTestId('owner-photo').locator('img').getAttribute('src')
    await pickPhoto(stage, '', 'retro-diagonal', button(stage, 'Sacarla de nuevo'))
    await page.waitForFunction(
      (src) =>
        document.querySelector('[data-testid="owner-photo"] img')?.getAttribute('src') !== src,
      old,
    )
    await page.getByTestId('advice').waitFor({ state: 'detached' })
    await stage.show(page.getByTestId('owner-photo'), 0.5)
    await stage.pause(400)
    await stage.mark('good', page.getByTestId('owner-photo'))
    await stage.pause(1800)
  })
  await stage.clip('v-fotos', async () => {
    for (const [slot, file] of BACKHOE.photos.slice(1)) {
      await goToSlot(stage, slot)
      await stage.pause(500)
      await pickPhoto(stage, slot, file, button(stage, 'Elegir una foto'))
      await stage.pause(700)
    }
    await stage.show(page.getByTestId('photo-progress'), 0.3)
    await stage.mark('progress', page.getByTestId('photo-progress'))
    await stage.pause(1200)
  })
  await stage.shot('09-fotos-completas')
  const draft = new URL(page.url()).pathname
  await stage.clip('v-borrador', async () => {
    await go(stage, '/cuenta')
    await page.getByTestId('listing-state').first().waitFor()
    await stage.pause(400)
    await stage.mark('draft', page.getByTestId('listing-state').first())
    await stage.pause(1500)
    await stage.tap(
      main(stage)
        .getByRole('link', { name: /Seguir|Continuar|Completar/ })
        .first(),
      { after: 0 },
    )
    await page.waitForURL(`**${draft}**`)
    await stage.pause(1200)
  })
  await page.getByLabel(/Precio que pedís/).waitFor()
  await stage.clip('v-precio', async () => {
    await fillPrice(stage, BACKHOE)
    await next(stage)
    await page.getByTestId('asset-title').waitFor()
    await stage.pause(1000)
  })
  await stage.shot('10-vista-previa')
  await stage.clip('v-revisar', async () => {
    await stage.show(page.getByTestId('asset-title'), 0.35)
    await stage.pause(1200)
    await stage.scroll(700, 1600)
    await submit(stage)
    await stage.show(page.getByTestId('submission-confirmation'), 0.45)
    await stage.pause(400)
    await stage.mark('sent', page.getByTestId('submission-confirmation'))
    await stage.pause(2200)
  })
  await stage.shot('11-enviada')
  await stage.close()
}

export async function openInQueue(stage, item) {
  const { page } = stage
  await go(stage, '/admin/moderacion?orden=recientes')
  const link = page.getByTestId('moderation-queue').getByRole('link', { name: item.title })
  await link.waitFor()
  await stage.pause(1000)
  await stage.mark('queue', page.getByTestId('moderation-queue'))
  await stage.pause(1000)
  await stage.tap(page.getByRole('link', { name: item.title }), { after: 0 })
  await page.getByTestId('workflow').waitFor()
  await stage.pause(900)
}
export async function publish(stage) {
  const { page } = stage
  const panel = page.getByTestId('workflow')
  const step = async (name, result) => {
    await stage.tap(panel.getByRole('button', { name, exact: true }), { after: 0 })
    await panel.getByRole('status').filter({ hasText: result }).waitFor()
    await stage.show(panel.getByRole('status'), 0.35)
    await stage.mark(name, panel.getByRole('status'))
    await stage.pause(1500)
  }
  await stage.show(panel, 0.5)
  await step('Aprobar versión', 'Todavía no es pública')
  await stage.type(panel.getByLabel(/Referencia del acuerdo/), 'DEMO-0001 (sin valor comercial)', {
    delay: 30,
  })
  await step('Registrar autorización', 'registrada')
  await step('Publicar', 'Publicado')
}

/** 2 · Administrar, from a computer. The correction in between is the owner's, from the phone. */
export async function review(options) {
  const stage = await openStage(DESKTOP, options)
  const { page } = stage
  await stage.clip('a-ingreso', () => staffSignIn(stage))
  await stage.shot('21-resumen-del-equipo')
  await go(stage, '/admin/moderacion?orden=recientes')
  await stage.shot('20-moderacion')
  await stage.clip('a-bandeja', () => openInQueue(stage, BACKHOE))
  await stage.shot('22-revision')
  await stage.clip('a-revision', async () => {
    await stage.scroll(900, 2200)
    await stage.scroll(700, 1800)
    await stage.pause(400)
  })
  await stage.clip('a-correccion', async () => {
    const form = page.getByTestId('corrections-form')
    await stage.show(form, 0.5)
    await stage.mark('form', form)
    await stage.choose(form.getByLabel(/1\. Qué hay que corregir/), { label: 'Horómetro' })
    await stage.type(form.getByLabel('Qué le pedís'), CORRECTION, { delay: 34 })
    await stage.tap(form.getByRole('button', { name: 'Pedir correcciones' }), { after: 0 })
    await page.getByTestId('workflow').getByText('Hay que corregir').waitFor()
    await stage.show(page.getByTestId('workflow'), 0.5)
    await stage.mark('asked', page.getByTestId('workflow'))
    await stage.pause(1500)
  })
  await stage.close()
}
export async function correct(options) {
  const stage = await openStage(PHONE, options)
  const { page } = stage
  await ownerSignIn(stage)
  await page.getByRole('link', { name: 'Ver y corregir' }).waitFor()
  await stage.shot('12-portal-con-correcciones')
  await stage.clip('c-correccion', async () => {
    const link = page.getByRole('link', { name: 'Ver y corregir' })
    await stage.show(link, 0.5)
    await stage.mark('pending', page.getByTestId('listing-state').first())
    await stage.pause(900)
    await stage.tap(link, { after: 0 })
    const corrections = page.getByTestId('corrections')
    await corrections.waitFor()
    await stage.pause(500)
    await stage.show(corrections, 0.4)
    await stage.mark('corrections', corrections)
    await stage.pause(2000)
    await stage.tap(corrections.getByRole('button', { name: /Ir a corregir: Foto/ }), {
      after: 700,
    })
    await pickPhoto(stage, '', 'retro-horometro', button(stage, 'Sacarla de nuevo'))
    await corrections.getByText('Resolviste todo').waitFor()
    await stage.show(page.getByTestId('owner-photo'), 0.45)
    await stage.mark('fixed', page.getByTestId('owner-photo'))
    await stage.pause(1600)
  })
  await stage.shot('13-correccion-resuelta')
  await page.goto(`${page.url().split('?')[0]}?paso=revisar`)
  await stage.clip('c-reenvio', async () => {
    await submit(stage)
    await stage.pause(1500)
  })
  await stage.close()
}
export async function approve(options) {
  const stage = await openStage(DESKTOP, options)
  const { page } = stage
  await staffSignIn(stage)
  await stage.clip('a-vuelve', () => openInQueue(stage, BACKHOE))
  await stage.clip('a-publicar', () => publish(stage))
  await stage.shot('23-publicada')
  await stage.clip('a-catalogo', async () => {
    await go(stage, '/maquinaria')
    const card = main(stage).getByRole('link', { name: BACKHOE.title })
    await card.waitFor()
    await stage.pause(1000)
    await stage.show(card, 0.5)
    await stage.mark('card', card)
    await stage.pause(1500)
    await stage.tap(card, { after: 0 })
    await page.getByTestId('asset-title').waitFor()
    await stage.pause(1500)
  })
  await stage.close()
}

/** 3 · Comprar, from a phone, without an account. */
export async function buy(options) {
  const stage = await openStage(PHONE, options)
  const { page } = stage
  await go(stage, '/')
  await stage.pause(1500)
  await stage.clip('b-inicio', async () => {
    await stage.pause(700)
    await page.getByRole('button', { name: 'Menú' }).click()
    await stage.pause(900)
    await stage.tap(visible(page.getByRole('link', { name: /Maquinaria/ })).first(), { after: 0 })
    await page.waitForURL(/maquinaria/)
    await stage.pause(1300)
  })
  await stage.shot('30-catalogo-maquinaria')
  await stage.clip('b-filtros', async () => {
    await stage.tap(page.locator('summary', { hasText: 'Buscar y filtrar' }), { after: 600 })
    await stage.type(page.locator('#f-q'), 'retroexcavadora', { delay: 60 })
    await stage.choose(page.locator('#f-marca'), 'Case')
    await stage.tap(page.getByRole('search').getByRole('button').first(), { after: 0 })
    await page.waitForURL(/q=retroexcavadora/)
    const card = main(stage).getByRole('link', { name: BACKHOE.title })
    await card.waitFor()
    await stage.pause(700)
    await stage.show(card, 0.5)
    await stage.mark('result', card)
    await stage.pause(1200)
    await stage.tap(card, { after: 0 })
    await page.getByTestId('asset-title').waitFor()
    await stage.pause(900)
  })
  await stage.clip('b-ficha', async () => {
    await stage.pause(900)
    const nextPhoto = page.getByRole('button', { name: /siguiente/i }).first()
    for (let i = 0; i < 3; i++) await stage.tap(nextPhoto, { at: 0.42, after: 800 })
    await stage.show(page.getByTestId('asset-title'), 0.3)
    await stage.pause(1200)
    await stage.scroll(900, 2200)
    await stage.pause(900)
  })
  await stage.shot('31-ficha')
  const panel = page.locator('#consultar')
  await stage.clip('b-consulta', async () => {
    await stage.choose(panel.getByLabel(/Qué necesitás/), 'visit')
    await stage.type(panel.getByLabel(/Tu nombre/), 'Comprador Demo', { delay: 45 })
    await stage.type(panel.getByLabel(/^Celular/), '300 000 0101', { delay: 45 })
    await stage.type(panel.getByLabel(/Mensaje/), '¿Se puede ver el sábado en la mañana?', {
      delay: 30,
    })
    await stage.tap(panel.getByRole('checkbox'), { after: 300 })
    await stage.tap(panel.getByRole('button', { name: 'Enviar consulta' }), { after: 0 })
    const received = page.getByTestId('inquiry-received')
    await received.waitFor()
    await stage.show(received, 0.45)
    await stage.pause(300)
    await stage.mark('received', received)
    await stage.pause(2600)
  })
  await stage.shot('32-consulta-recibida')
  await stage.close()
}
export async function followUp(options) {
  const stage = await openStage(DESKTOP, options)
  const { page } = stage
  await staffSignIn(stage)
  await go(stage, '/admin')
  await stage.shot('24-resumen-con-consulta')
  await stage.clip('l-resumen', async () => {
    await stage.pause(700)
    await stage.mark('pending', page.getByTestId('pending-work'))
    await stage.pause(1700)
    await stage.tap(
      page.getByTestId('pending-work').getByRole('link', { name: /Consultas nuevas/ }),
      { after: 0 },
    )
    await page.getByTestId('leads').waitFor()
    await stage.pause(900)
    await stage.mark('leads', page.getByTestId('leads').getByRole('listitem').first())
    await stage.pause(1200)
  })
  await stage.shot('25-consultas')
  await stage.clip('l-seguimiento', async () => {
    await stage.tap(page.getByRole('link', { name: 'Comprador Demo' }), { after: 0 })
    await page.getByTestId('lead-status').waitFor()
    await stage.pause(1100)
    await stage.type(
      page.getByLabel(/Agregar una nota/),
      'Quiere verla el sábado. Confirmar con la propietaria.',
      { delay: 34 },
    )
    await stage.tap(button(stage, 'Guardar la nota'), { after: 0 })
    await page.getByTestId('notes').getByText('Quiere verla').waitFor()
    await stage.pause(900)
    await stage.tap(button(stage, 'Ya hablé con la persona'), { after: 0 })
    await page.getByTestId('lead-status').filter({ hasText: 'Contactada' }).waitFor()
    await stage.show(page.getByTestId('lead-status'), 0.35)
    await stage.mark('status', page.getByTestId('lead-status'))
    await stage.pause(1800)
  })
  await stage.shot('26-seguimiento')
  await stage.close()
}
