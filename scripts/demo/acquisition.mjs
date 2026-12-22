import { randomUUID } from 'node:crypto'
import { accessToken } from '../../tests/support/local-accounts.ts'
import {
  BACKHOE,
  button,
  fillData,
  fillPrice,
  fillState,
  go,
  goToSlot,
  main,
  next,
  openInQueue,
  ownerSignIn,
  pickPhoto,
  publish,
  staffSignIn,
  startListing,
  submit,
} from './flows.mjs'
import { DESKTOP, openStage, PHONE } from './stage.mjs'
import { accounts, BASE } from './target.mjs'

/**
 * The demo of RFC-006.1 (docs/operations/demo-guide.md): from an owner written down to a paid
 * service, and a second, separate operation that ends in a commission. Every action is one the
 * system really performs. Phones are landlines 601 000 00NN: a Colombian local number never starts
 * with 0, so none of them can belong to anybody.
 */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
const plus = (days) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10)

export const CLIENT = {
  name: 'Constructora Andina Demo S.A.S.',
  phone: '601 000 0010',
  source: 'construction_company',
  basis: 'Pidió que lo llamemos para vender las máquinas de una obra terminada',
  contact: 'Laura Demo',
  location: 'Bucaramanga, Santander',
  count: '5',
  types: 'Excavadora, retroexcavadora, volqueta, minicargador y vibrocompactador',
  machines: [
    'Excavadora de oruga 20 t',
    'Retroexcavadora 4x4',
    'Volqueta doble troque',
    'Minicargador',
    'Vibrocompactador',
  ],
}
export const PHONE_CLIENT = {
  name: 'Transportes del Llano Demo',
  phone: '601 000 0020',
  source: 'facebook_marketplace',
  basis: 'Escribió por la publicación y pidió que lo llamemos',
  location: 'Villavicencio, Meta',
  count: '2',
  types: 'Retroexcavadora y volqueta',
  machines: ['Retroexcavadora', 'Volqueta sencilla'],
}
/** Second operation: a machine already published, a buyer and a sale. Not linked to the order. */
export const FOR_SALE = {
  ...BACKHOE,
  title: 'Demo · Retroexcavadora Case 580N 4x4 2018',
  model: '580N',
  year: '2018',
  department: 'Santander',
  city: 'Bucaramanga',
  usage: [/Horas de trabajo/, '4.150'],
  price: '215.000.000',
  defects: 'Desgaste normal en los dientes del balde',
  description:
    'Publicación de demostración: no está en venta. Retroexcavadora de obra, con mantenimiento al día.',
  photos: BACKHOE.photos.map(([slot, file]) =>
    file === 'retro-horometro-lejos' ? [slot, 'retro-horometro'] : [slot, file],
  ),
}
export const BUYER = {
  name: 'Comprador Demo',
  phone: '601 000 0099',
  message: '¿Aceptan una oferta? Puedo pagar de contado.',
}
const FINAL_PRICE = '200.000.000'

// ------------------------------------------------------------------ the rest of the portfolio

/** Same database functions the screens call, with the team's session and its second factor. */
async function teamApi() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key)
    throw new Error('Faltan SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY de la base local.')
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('La cartera de fondo se carga solo en la base local.')
  const token = await accessToken(url, key, accounts().staff.email, true)
  return async (fn, body) => {
    const response = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: key,
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(`${fn}: ${JSON.stringify(data)}`)
    return data
  }
}

const PORTFOLIO = [
  {
    name: 'Agregados del Río Demo S.A.S.',
    party: 'company',
    phone: '+576010000031',
    source: 'referral',
    count: 3,
    types: 'Cargador, volqueta y excavadora',
    location: 'Neiva, Huila',
    to: 'interested',
  },
  {
    name: 'Transportes Sabana Demo',
    party: 'company',
    phone: '+576010000032',
    source: 'facebook_marketplace',
    count: 2,
    types: 'Volquetas',
    location: 'Mosquera, Cundinamarca',
    to: 'contacted',
  },
  {
    name: 'Jorge Demo Pardo',
    party: 'person',
    phone: '+576010000033',
    source: 'tiktok',
    count: 1,
    types: 'Retroexcavadora',
    location: 'Tunja, Boyacá',
    to: 'new',
  },
  {
    name: 'Inversiones Altiplano Demo',
    party: 'company',
    phone: '+576010000034',
    source: 'instagram',
    count: 4,
    types: 'Excavadoras',
    location: 'Duitama, Boyacá',
    to: 'new',
  },
  {
    name: 'Martha Demo Rincón',
    party: 'person',
    phone: '+576010000035',
    source: 'whatsapp',
    count: 1,
    types: 'Minicargador',
    location: 'Ibagué, Tolima',
    to: 'contacted',
    followUp: 'Llamar para saber si consiguió los papeles',
  },
  {
    name: 'Obras Civiles Demo Ltda.',
    party: 'company',
    phone: '+576010000036',
    source: 'direct',
    count: 2,
    types: 'Motoniveladora y vibrocompactador',
    location: 'Pereira, Risaralda',
    to: 'proposal_sent',
  },
  {
    name: 'Equipos Demo del Caribe',
    party: 'company',
    phone: '+576010000037',
    source: 'referral',
    count: 2,
    types: 'Grúa y montacargas',
    location: 'Barranquilla, Atlántico',
    to: 'lost',
  },
]

/** Owners in every stage, so the board looks like a working week. Nothing is filmed. */
export async function portfolio() {
  const rpc = await teamApi()
  for (const p of PORTFOLIO) {
    const id = await rpc('create_prospect', {
      p_party_type: p.party,
      p_name: p.name,
      p_phone: p.phone,
      p_source: p.source,
      p_basis: 'Pidió que lo contactemos (dato de demostración)',
      p_idempotency_key: randomUUID(),
      p_location: p.location,
      p_machine_count: p.count,
      p_machine_types: p.types,
    })
    if (p.to === 'new') continue
    await rpc('record_prospect_activity', {
      p_prospect_id: id,
      p_kind: 'call',
      p_body: 'Primera llamada.',
      p_reached: true,
      p_idempotency_key: randomUUID(),
    })
    if (p.followUp)
      await rpc('schedule_prospect_follow_up', {
        p_prospect_id: id,
        p_kind: 'call',
        p_action: p.followUp,
        p_due_on: today,
        p_due_time: '16:00',
      })
    if (p.to === 'lost')
      await rpc('close_prospect', { p_prospect_id: id, p_reason: 'sells_alone', p_note: '' })
    if (p.to === 'interested' || p.to === 'proposal_sent')
      await rpc('move_prospect', { p_prospect_id: id, p_to: 'interested' })
    if (p.to === 'proposal_sent') {
      const proposal = await rpc('create_proposal', {
        p_prospect_id: id,
        p_machine_count: p.count,
        p_use_package: true,
        p_base_price: null,
        p_custom_reason: '',
        p_adjustment: 0,
        p_adjustment_reason: '',
        p_extra_costs: 0,
        p_extra_costs_detail: '',
        p_scope: 'Servicio profesional de demostración.',
        p_valid_until: plus(15),
        p_machines: [{ description: 'Motoniveladora' }, { description: 'Vibrocompactador' }],
        p_idempotency_key: randomUUID(),
      })
      await rpc('send_proposal', { p_proposal_id: proposal })
    }
  }
}

/** The machine of the second operation, published the way every listing is, and a buyer's inquiry. */
export async function listing() {
  const phone = await openStage(PHONE, {})
  await ownerSignIn(phone)
  await go(phone, '/cuenta/publicaciones/nueva')
  await startListing(phone, FOR_SALE)
  await fillData(phone, FOR_SALE)
  await next(phone)
  await fillState(phone, FOR_SALE)
  await next(phone)
  for (const [slot, file] of FOR_SALE.photos) {
    await goToSlot(phone, slot)
    await pickPhoto(phone, slot, file, button(phone, 'Elegir una foto'))
  }
  await next(phone)
  await fillPrice(phone, FOR_SALE)
  await next(phone)
  await submit(phone)
  await phone.close()

  const desk = await openStage(DESKTOP, { pace: 0 })
  await staffSignIn(desk)
  await openInQueue(desk, FOR_SALE)
  await publish(desk)
  await desk.close()

  const buyer = await openStage(PHONE, { pace: 0 })
  await go(buyer, '/maquinaria')
  await buyer.page.getByRole('link', { name: FOR_SALE.title }).first().click()
  const panel = buyer.page.locator('#consultar')
  await panel.getByLabel(/Qué necesitás/).selectOption('offer')
  await panel.getByLabel(/Tu nombre/).fill(BUYER.name)
  await panel.getByLabel(/^Celular/).fill(BUYER.phone)
  await panel.getByLabel(/Mensaje/).fill(BUYER.message)
  await panel.getByRole('checkbox').check()
  await panel.getByRole('button', { name: 'Enviar consulta' }).click()
  await buyer.page.getByTestId('inquiry-received').waitFor()
  await buyer.close()
}

// ------------------------------------------------------------------ shared steps

const notice = (stage, text) =>
  stage.page.getByTestId('commerce-notice').filter({ hasText: text }).waitFor()
const prospectStage = (stage, text) =>
  stage.page.getByTestId('prospect-stage').first().filter({ hasText: text }).waitFor()
async function openPanel(stage, title) {
  await stage.tap(
    stage.page.getByRole('button', { name: title, exact: true, expanded: false }).first(),
    { after: 600 },
  )
}
/** Fields the app fills in by itself (a balance, a count) are shown, not typed over. */
async function fillIn(stage, locator, text, mark, delay = 60) {
  await locator.waitFor()
  if ((await locator.inputValue()) === text) {
    await stage.show(locator, 0.45)
    await stage.mark(mark, locator)
    await stage.pause(1500)
    return
  }
  await locator.fill('')
  await stage.type(locator, text, { delay })
}
/** Tap, then the value at once: date and time pickers belong to the browser, not to the page. */
async function setValue(stage, locator, value) {
  await stage.tap(locator, { after: 200 })
  await locator.fill(value)
  await stage.pause(300)
}

async function writeDown(stage, who, { more = true } = {}) {
  const { page } = stage
  await stage.type(page.getByLabel(/^Nombre o razón social/), who.name, { delay: 34 })
  await stage.type(page.getByLabel(/^Teléfono/), who.phone, { delay: 50 })
  await stage.choose(page.getByLabel(/^Cómo llegó/), who.source)
  await stage.type(page.getByLabel(/^Cómo aceptó/), who.basis, { delay: 16 })
  if (more) {
    await openPanel(stage, 'Más datos (opcional)')
    if (who.contact) {
      await stage.choose(page.getByLabel(/^Es( |$)/), 'company')
      await stage.type(page.getByLabel(/^Persona de contacto/), who.contact, { delay: 40 })
    }
    await stage.type(page.getByLabel(/^Ubicación/), who.location, { delay: 30 })
    await stage.type(page.getByLabel(/^Máquinas/), who.count, { delay: 80 })
    await stage.type(page.getByLabel(/^De qué tipo/), who.types, { delay: 14 })
  }
  await stage.tap(button(stage, 'Anotar'), { after: 0 })
  await page.waitForURL(/\/admin\/captacion\/[0-9a-f-]{36}$/)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await stage.pause(500)
}
async function firstCall(stage, detail) {
  const { page } = stage
  const form = page.locator('form').filter({ hasText: 'Qué pasó' })
  await stage.show(form, 0.45)
  await stage.choose(form.getByLabel(/¿Pudieron hablar\?/), 'yes')
  await stage.type(form.getByLabel(/^Detalle/), detail, { delay: 22 })
  await stage.tap(form.getByRole('button', { name: 'Guardar en el historial' }), { after: 0 })
  await prospectStage(stage, 'Contactado')
  await stage.show(page.getByTestId('prospect-stage').first(), 0.3)
  await stage.mark('contacted', page.getByTestId('prospect-stage').first())
  await stage.pause(1400)
}
async function followUp(stage, detail, time) {
  const { page } = stage
  await openPanel(stage, 'Programar un seguimiento')
  const form = page.locator('form').filter({ hasText: 'Qué hay que hacer' })
  await stage.choose(form.getByLabel(/Qué hay que hacer/), 'visit')
  await stage.type(form.getByLabel(/^Detalle/), detail, { delay: 22 })
  await setValue(stage, form.getByLabel(/^Fecha/), plus(1))
  await setValue(stage, form.getByLabel(/^Hora/), time)
  await stage.tap(form.getByRole('button', { name: 'Programar' }), { after: 0 })
  await notice(stage, 'Seguimiento programado')
  const agenda = page.getByTestId('follow-ups')
  await agenda.filter({ hasText: 'Mañana' }).waitFor()
  await stage.show(agenda, 0.45)
  await stage.mark('follow-up', agenda)
  await stage.pause(1600)
}
async function interested(stage) {
  const { page } = stage
  await stage.tap(button(stage, 'Le interesa el servicio'), { after: 0 })
  await prospectStage(stage, 'Interesado')
  await stage.show(page.getByTestId('prospect-stage').first(), 0.3)
  await stage.mark('interested', page.getByTestId('prospect-stage').first())
  await stage.pause(1200)
}
async function draftProposal(stage, who) {
  const { page } = stage
  await stage.tap(main(stage).getByRole('link', { name: 'Preparar una propuesta' }), { after: 0 })
  const count = page.getByLabel(/¿Cuántas máquinas incluye\?/)
  await count.waitFor()
  await stage.pause(700)
  // The prospect's own count comes already written: only a different one is typed.
  if ((await count.inputValue()) === who.count) {
    await stage.mark('count', count)
    await stage.pause(1600)
  } else {
    await count.fill('')
    await stage.type(count, who.count, { delay: 120 })
  }
  await stage.tap(button(stage, 'Seguir'), { after: 0 })
  const price = page.getByLabel(/^Precio/)
  await price.waitFor()
  await stage.show(price, 0.4)
  await stage.mark('price', price)
  await stage.pause(1800)
  for (const [i, machine] of who.machines.entries())
    await stage.type(page.getByLabel(`Máquina ${i + 1}`), machine, { delay: 24, after: 80 })
  const scope = page.getByLabel(/^Alcance/)
  await stage.show(scope, 0.45)
  await stage.mark('scope', scope)
  await stage.pause(1800)
  await stage.tap(button(stage, 'Guardar el borrador'), { after: 0 })
  await page.waitForURL(/\/admin\/propuestas\/[0-9a-f-]{36}$/)
  await page.getByTestId('proposal-status').waitFor()
  await stage.pause(800)
  await stage.tap(button(stage, 'Marcar como enviada'), { after: 0 })
  await page.getByTestId('proposal-status').filter({ hasText: 'Enviada' }).waitFor()
  await stage.show(page.getByTestId('proposal-status'), 0.3)
  await stage.mark('sent', page.getByTestId('proposal-status'))
  await stage.pause(1400)
}
async function accept(stage) {
  const { page } = stage
  await stage.tap(button(stage, 'Registrar la aceptación'), { after: 700 })
  await stage.tap(button(stage, 'Sí, registrar la aceptación'), { after: 0 })
  await page.waitForURL(/\/admin\/servicios\/[0-9a-f-]{36}$/)
  const status = page.getByTestId('payment-status').first()
  await status.waitFor()
  await stage.pause(600)
  await stage.mark('order', page.getByTestId('order-money'))
  await stage.pause(1800)
}

// ------------------------------------------------------------------ filmed acts

/** Desktop: the owner written down, contacted, followed up and on the board; proposal and order. */
export async function acquire(options) {
  const stage = await openStage(DESKTOP, options)
  const { page } = stage
  await staffSignIn(stage)
  await go(stage, '/admin/captacion/nuevo')
  await page.getByLabel(/^Nombre o razón social/).waitFor()
  await stage.shot('50-anotar-propietario')
  await stage.clip('d-anotar', () => writeDown(stage, CLIENT))
  await stage.clip('d-ficha', async () => {
    await stage.mark('header', page.locator('main header').first())
    await stage.pause(1600)
    const data = page.getByRole('heading', { name: 'Datos', exact: true })
    await stage.show(data, 0.25)
    await stage.mark('data', data.locator('xpath=..'))
    await stage.pause(2200)
  })
  await stage.clip('d-contacto', () =>
    firstCall(stage, 'Quiere vender las cinco. Pidió una propuesta por todo el paquete.'),
  )
  await stage.clip('d-seguimiento', () => followUp(stage, 'Ver las máquinas en el patio', '09:00'))
  await stage.shot('51-prospecto-contactado')
  const prospect = page.url()
  await stage.clip('d-tablero', async () => {
    await go(stage, '/admin/captacion')
    const board = page.getByTestId('prospect-board')
    await board.waitFor()
    await stage.pause(900)
    await stage.mark('board', board)
    await stage.pause(1200)
    const column = page.getByRole('region', { name: /Contactado/ })
    await stage.mark('column', column)
    await stage.pause(1600)
  })
  await stage.shot('52-captacion-tablero')
  await page.goto(prospect)
  await page.getByTestId('prospect-stage').first().waitFor()
  await stage.clip('d-interes', () => interested(stage))
  await stage.clip('d-propuesta', () => draftProposal(stage, CLIENT))
  await stage.shot('53-propuesta-enviada')
  const proposal = page.url()
  await stage.clip('d-imprimir', async () => {
    await stage.tap(main(stage).getByRole('link', { name: 'Ver para compartir o imprimir' }), {
      after: 0,
    })
    const printable = page.getByTestId('printable-proposal')
    await printable.waitFor()
    await stage.pause(1500)
    await stage.scroll(520, 1800)
    const total = printable.getByRole('row', { name: /^Total/ })
    await stage.show(total, 0.4)
    await stage.mark('total', total)
    await stage.pause(1600)
    const notInvoice = printable.getByText(/No es una factura/)
    await stage.show(notInvoice, 0.5)
    await stage.mark('not-invoice', notInvoice)
    await stage.pause(2200)
  })
  await stage.shot('54-propuesta-imprimible')
  await page.goto(proposal)
  await page.getByTestId('proposal-status').waitFor()
  await stage.clip('d-aceptar', () => accept(stage))
  await stage.shot('55-orden-sin-cobrar')
  await stage.clip('d-cobro', async () => {
    const form = page.locator('form').filter({ hasText: 'Cómo pagó' })
    await stage.show(form, 0.45)
    await fillIn(stage, form.getByLabel(/^Importe/), '4.000.000', 'balance', 70)
    await fillIn(stage, form.getByLabel(/^Cómo pagó/), 'Transferencia', 'how', 40)
    await stage.tap(form.getByRole('button', { name: 'Registrar el cobro' }), { after: 0 })
    await page.getByTestId('payment-status').first().filter({ hasText: 'Cobrada' }).waitFor()
    await stage.show(page.getByTestId('order-money'), 0.35)
    await stage.mark('paid', page.getByTestId('order-money'))
    await stage.pause(2200)
  })
  await stage.clip('d-maquinas', async () => {
    const items = page.getByTestId('items')
    await stage.show(items, 0.3)
    await stage.mark('items', items)
    await stage.pause(2600)
    const ready = page.getByTestId('ready-for-planning')
    await stage.show(ready, 0.5)
    await stage.mark('ready', ready)
    await stage.pause(3000)
  })
  await stage.shot('56-orden-cobrada')
  await stage.clip('d-panel', async () => {
    await go(stage, '/admin')
    const pending = page.getByTestId('pending-work')
    await pending.waitFor()
    await stage.pause(800)
    await stage.mark('tasks', pending)
    await stage.pause(2600)
  })
  await stage.shot('57-panel')
  await stage.close()
}

/** Desktop: the second operation, from the buyer's inquiry to the commission to collect. */
export async function commission(options) {
  const stage = await openStage(DESKTOP, options)
  const { page } = stage
  await staffSignIn(stage)
  await go(stage, '/admin/consultas')
  await page.getByTestId('leads').waitFor()
  await stage.clip('d-consulta', async () => {
    await stage.pause(700)
    const lead = page.getByTestId('leads').getByRole('listitem').filter({ hasText: BUYER.name })
    await stage.mark('lead', lead)
    await stage.pause(1600)
    await stage.tap(page.getByRole('link', { name: BUYER.name }), { after: 0 })
    await page.getByRole('button', { name: 'Abrir una oportunidad' }).waitFor()
    await stage.pause(900)
    await stage.tap(button(stage, 'Abrir una oportunidad'), { after: 0 })
    await page.waitForURL(/\/admin\/oportunidades\/[0-9a-f-]{36}$/)
    await page.getByTestId('stage').first().waitFor()
    await stage.pause(700)
    await stage.mark('opportunity', page.locator('main header').first())
    await stage.pause(1600)
  })
  await stage.shot('60-oportunidad')
  await stage.clip('d-negociacion', async () => {
    const form = page.locator('form').filter({ hasText: 'Qué pasó' })
    await stage.show(form, 0.45)
    await stage.choose(form.getByLabel(/¿Pudieron hablar\?/), 'yes')
    await stage.type(form.getByLabel(/^Detalle/), 'Vio la máquina y quiere ofertar.', { delay: 24 })
    await stage.tap(form.getByRole('button', { name: 'Guardar en el historial' }), { after: 0 })
    await page.getByTestId('stage').first().filter({ hasText: 'Contactada' }).waitFor()
    await stage.pause(600)
    await stage.tap(button(stage, 'Pasar a negociación'), { after: 0 })
    await page.getByTestId('stage').first().filter({ hasText: 'En negociación' }).waitFor()
    await stage.pause(600)
    await openPanel(stage, 'Registrar una oferta')
    const offer = page.locator('form').filter({ hasText: 'De quién es' })
    await fillIn(stage, offer.getByLabel(/^Importe/), FINAL_PRICE, 'amount')
    await stage.tap(offer.getByRole('button', { name: 'Registrar la oferta' }), { after: 0 })
    await notice(stage, 'Oferta registrada')
    const offers = page.getByTestId('offers')
    await stage.show(offers, 0.4)
    await stage.mark('offer', offers)
    await stage.pause(1400)
    await stage.tap(page.getByRole('button', { name: 'Aceptar', exact: true }), { after: 0 })
    await notice(stage, 'Todavía no es una reserva ni una venta')
    await stage.pause(1400)
  })
  await stage.clip('d-venta', async () => {
    await openPanel(stage, 'Confirmar la venta')
    const sale = page.locator('form').filter({ hasText: 'No registra pagos ni comisiones' })
    const price = sale.getByLabel(/^Precio final/)
    await stage.show(price, 0.45)
    await stage.mark('final', price)
    await stage.pause(1500)
    await stage.tap(sale.getByRole('button', { name: 'Confirmar la venta' }), { after: 700 })
    await stage.tap(sale.getByRole('button', { name: 'Sí, confirmar la venta' }), { after: 0 })
    await page.getByTestId('stage').first().filter({ hasText: 'Ganada' }).waitFor()
    await stage.pause(700)
    await stage.tap(page.getByRole('link', { name: /Ver la venta VEN-/ }), { after: 0 })
    await page.getByTestId('final-price').waitFor()
    await stage.pause(600)
    await stage.mark('sale', page.getByTestId('final-price'))
    await stage.pause(1800)
  })
  await stage.shot('61-venta')
  await stage.clip('d-comision', async () => {
    const who = page.getByLabel(/Quién lo trajo/)
    await stage.show(who, 0.45)
    await stage.choose(who, 'tlv')
    await stage.type(
      page.getByLabel(/^Por qué/),
      'Llegó por la publicación y lo atendió el equipo',
      {
        delay: 18,
      },
    )
    await stage.tap(button(stage, 'Guardar la atribución'), { after: 0 })
    await notice(stage, 'Atribución guardada')
    await stage.pause(700)
    await openPanel(stage, 'Registrar la comisión')
    const form = page.locator('form').filter({ hasText: 'Qué tan firme es' })
    await stage.show(form, 0.45)
    await stage.mark('terms', form.getByText('4% del precio final').first())
    await stage.pause(1800)
    await stage.tap(form.getByRole('button', { name: 'Registrar la comisión' }), { after: 0 })
    await page.getByTestId('commission-status').filter({ hasText: 'Acordada' }).waitFor()
    await stage.show(page.getByTestId('commission'), 0.4)
    await stage.mark('commission', page.getByTestId('commission'))
    await stage.pause(1800)
    await stage.tap(button(stage, 'Confirmar que ya corresponde cobrarla'), { after: 700 })
    await stage.tap(button(stage, /^Sí, confirmar que ya corresponde/), { after: 0 })
    await page.getByTestId('commission-status').filter({ hasText: 'Pendiente de cobro' }).waitFor()
    await stage.show(page.getByTestId('commission-status'), 0.35)
    await stage.mark('to-collect', page.getByTestId('commission'))
    await stage.pause(2000)
  })
  await stage.shot('62-comision')
  await stage.clip('d-reportes', async () => {
    await go(stage, '/admin/reportes')
    await page.getByTestId('report-income').waitFor()
    await stage.pause(900)
    for (const id of ['report-commissions', 'report-acquisition', 'report-services']) {
      const block = page.getByTestId(id)
      await stage.show(block, 0.42)
      await stage.mark(id, block)
      await stage.pause(2000)
    }
    const income = page.getByTestId('report-income')
    await stage.show(income, 0.5)
    await stage.mark('report-income', income)
    await stage.pause(3000)
  })
  await stage.shot('63-reportes')
  await stage.close()
}

/** Phone: the same work from the field, for a second owner. */
export async function field(options) {
  const stage = await openStage(PHONE, options)
  const { page } = stage
  await staffSignIn(stage)
  await go(stage, '/admin/captacion')
  await page.getByTestId('prospects').waitFor()
  await stage.clip('m-cartera', async () => {
    await stage.pause(900)
    await stage.mark('list', page.getByTestId('prospects'))
    await stage.scroll(500, 1600)
    await stage.pause(700)
    await stage.scroll(-500, 1000)
    await stage.tap(main(stage).getByRole('link', { name: 'Anotar un propietario' }), { after: 0 })
    await page.getByLabel(/^Nombre o razón social/).waitFor()
    await stage.pause(700)
  })
  await stage.clip('m-anotar', () => writeDown(stage, PHONE_CLIENT))
  await stage.clip('m-ficha', async () => {
    await stage.mark('header', page.locator('main header').first())
    await stage.pause(2200)
  })
  await stage.clip('m-contacto', () =>
    firstCall(stage, 'Tiene dos máquinas para vender este semestre.'),
  )
  await stage.clip('m-seguimiento', () =>
    followUp(stage, 'Visitar el patio en Villavicencio', '10:00'),
  )
  const prospect = page.url()
  await stage.clip('m-embudo', async () => {
    await go(stage, '/admin/captacion')
    const row = page
      .getByTestId('prospects')
      .getByRole('listitem')
      .filter({ hasText: PHONE_CLIENT.name })
    await row.waitFor()
    await stage.pause(700)
    await stage.show(row, 0.45)
    await stage.mark('row', row)
    await stage.pause(2000)
  })
  await page.goto(prospect)
  await page.getByTestId('prospect-stage').first().waitFor()
  await stage.clip('m-interes', () => interested(stage))
  await stage.clip('m-propuesta', () => draftProposal(stage, PHONE_CLIENT))
  await stage.clip('m-aceptar', () => accept(stage))
  await stage.shot('58-celular-orden')
  await stage.close()
}

export { BASE }
