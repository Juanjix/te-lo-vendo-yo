import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { isMobile, watchConsole } from './helpers'
import {
  api,
  capture,
  healthy,
  jpeg,
  mailedLink,
  NO_STACK,
  ownerSignIn,
  PASSWORD,
  photo,
  staffSignIn,
} from './support/local'

/**
 * RFC-005 against the REAL local Supabase stack: an owner prepares and sends a listing, the team
 * asks for corrections and publishes it, a buyer asks about it. Once for machinery, once for a
 * vehicle. Everything is synthetic; e-mails stay in the local mailbox.
 */
test.skip(NO_STACK, 'requiere el stack local de Supabase')
test.use({ actionTimeout: 8_000 })

const SCENARIOS = {
  maquinaria: {
    category: 'Retroexcavadora',
    heading: 'Contanos qué máquina es',
    brand: 'Marca de ejemplo',
    model: 'Demo 90',
    usage: { label: /Horas de trabajo/, unknown: /No sé las horas/, value: '6.200' },
    slots: [
      'Vista general en diagonal',
      'Perfil',
      'Trasera',
      'Cabina del operador',
      'Horómetro',
      'Tren de rodaje o llantas',
    ],
    privateSlot: 'Placa de identificación',
    corrected: 'Horómetro',
    path: '/maquinaria',
  },
  vehiculo: {
    category: 'Camioneta',
    heading: 'Contanos qué vehículo es',
    brand: 'Marca de ejemplo',
    model: 'Demo Pick-up',
    usage: { label: /Kilometraje/, unknown: /No sé el kilometraje/, value: '88.000' },
    slots: [
      'Frente en diagonal',
      'Lado izquierdo',
      'Lado derecho',
      'Trasera en diagonal',
      'Interior delantero',
      'Tablero y kilometraje',
    ],
    privateSlot: null,
    corrected: 'Tablero y kilometraje',
    path: '/vehiculos',
  },
} as const

const stepLink = async (page: Page, name: string) => {
  await expect(page.locator('#step-title')).toBeVisible()
  if (
    (await page.getByText('Ver todos los pasos').isVisible()) &&
    !(await page.locator('details[open] ol').count())
  )
    await page.getByText('Ver todos los pasos').click()
  await page
    .getByRole('button', { name: new RegExp(`^(✓|\\d)?\\s*${name}\\s*,`) })
    .filter({ visible: true })
    .click()
}
const savedState = (page: Page) => page.getByTestId('save-state').filter({ visible: true })
const saved = (page: Page) =>
  expect(savedState(page)).toHaveAttribute('data-status', 'saved', { timeout: 15_000 })
async function addPhoto(page: Page, slot: string, buffer: Buffer) {
  await page.getByRole('button', { name: new RegExp(`^${slot}`) }).click()
  await expect(page.locator('#slot-title')).toHaveText(slot)
  await page.getByLabel(`Elegir foto: ${slot}`).setInputFiles(jpeg('foto', buffer))
  await expect(page.getByTestId('owner-photo').first()).toBeVisible({ timeout: 15_000 })
}

for (const [name, scenario] of Object.entries(SCENARIOS)) {
  test.describe(`${name}: del propietario al comprador`, () => {
    test.describe.configure({ mode: 'serial' })
    const run = `${Date.now().toString(36)}${name[0]}`
    let email = ''
    let listingUrl = ''
    let reference = ''
    let publicPath = ''
    const title = `[Sintético] ${scenario.category} ${run}`

    test('A1. se registra, confirma su correo y empieza', async ({ page }, testInfo) => {
      email = `nueva.${testInfo.project.name}.${run}@tlv.test`
      const problems = watchConsole(page)
      await page.goto('/cuenta/registro')
      await page.getByRole('button', { name: 'Crear mi cuenta' }).click()
      await expect(page.locator('main').getByRole('alert').first()).toBeVisible()
      await healthy(page, 'registro')
      await page.reload()
      await page.getByLabel(/^Nombre/).fill('Persona')
      await page.getByLabel(/^Apellido/).fill('De Prueba')
      await page.getByLabel(/^Correo/).fill(email)
      await page.getByLabel(/^Celular/).fill('300 000 0101')
      await page.getByLabel(/^Contraseña/).fill(PASSWORD)
      await page.getByRole('checkbox', { name: /Autorizo/ }).check()
      if (name === 'maquinaria') await capture(page, '01-registro')
      await page.getByRole('button', { name: 'Crear mi cuenta' }).click()
      await expect(page.getByTestId('registration-sent')).toBeVisible()

      // Not confirmed yet: no session.
      await page.goto('/cuenta')
      await expect(page).toHaveURL(/\/cuenta\/ingresar\?siguiente=/)
      await page.goto(await mailedLink(email))
      await page.getByRole('button', { name: 'Confirmar mi correo' }).click()
      await expect(page.getByText('tu cuenta está confirmada')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Todavía no publicaste nada' })).toBeVisible()
      await healthy(page, 'portal vacío')
      if (name === 'maquinaria') await capture(page, '02-portal-vacio')

      await page.getByRole('link', { name: 'Publicar mi activo' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Qué querés vender?')
      await page.getByRole('radio', { name: scenario.category, exact: true }).check()
      await healthy(page, 'selección')
      await capture(page, `03-seleccion-${name}`)
      await page.getByRole('button', { name: 'Empezar' }).click()
      await expect(page).toHaveURL(/\/cuenta\/publicaciones\/[0-9a-f-]{36}$/)
      listingUrl = new URL(page.url()).pathname
      await expect(page.getByRole('heading', { name: scenario.heading })).toBeVisible()
      expect(problems).toEqual([])
    })

    test('A2. completa los datos: se guardan solos, sin perder nada', async ({ page, context }) => {
      await ownerSignIn(page, email)
      await page.goto(listingUrl)
      await page.getByLabel(/^Marca/).fill(scenario.brand)
      await page.getByLabel(/^Año/).fill('1800')
      await saved(page)
      await expect(page.locator('#year-error')).toBeVisible() // the rest is stored, the year is not
      await page.getByLabel(/^Modelo/).fill(scenario.model)
      await page.getByLabel(/^Año/).fill('2016')
      await page.getByLabel(/Departamento/).selectOption('Antioquia')
      await page.getByLabel(/Municipio o ciudad/).fill('Medellín')
      if (name === 'vehiculo') {
        await page.getByLabel(/Transmisión/).selectOption('manual')
        await page.getByLabel(/Combustible/).selectOption('diesel')
      }
      await saved(page)
      await healthy(page, 'datos')
      await capture(page, `04-datos-${name}`)
      await page.reload()
      await expect(page.getByLabel(/^Modelo/).filter({ visible: true })).toHaveCount(0) // resumes at the next step
      await expect(page.getByRole('heading', { name: /¿Cómo está/ })).toBeVisible()

      // Without connection it says so, keeps the text, and stores it when the signal returns.
      await page.getByRole('radio', { name: 'Funciona, con detalles' }).check()
      await saved(page)
      await context.setOffline(true)
      await page.getByRole('radio', { name: 'Bueno' }).check()
      await expect(savedState(page)).toHaveText('Sin guardar: no hay conexión')
      await page.getByLabel(/Defectos que conocés/).fill('Fuga leve en un cilindro')
      if (name === 'maquinaria') await capture(page, '05-sin-conexion')
      await context.setOffline(false)
      await saved(page)
      await page.getByRole('checkbox', { name: scenario.usage.unknown }).check()
      await expect(page.getByLabel(scenario.usage.label)).toBeDisabled()
      await page.getByRole('checkbox', { name: scenario.usage.unknown }).uncheck()
      await page.getByLabel(scenario.usage.label).fill(scenario.usage.value)
      await saved(page)
      await healthy(page, 'estado')
      await capture(page, `06-estado-${name}`)
      await page.reload()
      await stepLink(page, 'Cómo está')
      await expect(page.getByRole('radio', { name: 'Bueno' })).toBeChecked()
      await expect(page.getByLabel(/Defectos que conocés/)).toHaveValue('Fuga leve en un cilindro')
    })

    test('A3. sube las fotos con la guía', async ({ page }, testInfo) => {
      test.setTimeout(90_000)
      await ownerSignIn(page, email)
      await page.goto(`${listingUrl}?paso=fotos`)
      await expect(page.getByTestId('photo-progress')).toHaveText(/^0 de 6/)
      await healthy(page, 'fotos')
      const [first, ...rest] = scenario.slots
      const input = page.getByLabel(`Elegir foto: ${first}`)
      await input.setInputFiles(jpeg('falsa', Buffer.from('<svg onload=alert(1)>')))
      await expect(page.getByText('No pudimos abrir la foto')).toBeVisible()
      await page.getByRole('button', { name: 'Descartar', exact: true }).click()
      await input.setInputFiles({
        name: 'IMG_0001.HEIC',
        mimeType: 'image/heic',
        buffer: Buffer.from('ftypheic'),
      })
      await expect(page.getByText(/no puede abrir fotos HEIC/)).toBeVisible()
      await page.getByRole('button', { name: 'Descartar', exact: true }).click()

      // Interrupted upload: says it is not stored, and the retry uses the same identifier.
      const ids: (string | null)[] = []
      await page.route('**/fotos?*', async (route) => {
        ids.push(new URL(route.request().url()).searchParams.get('carga'))
        if (ids.length === 1) await route.abort('connectionreset')
        else await route.continue()
      })
      await input.setInputFiles(jpeg('uno', await photo(`${run} ${first}`, { dark: true })))
      await expect(page.getByText('La foto todavía no está guardada')).toBeVisible()
      await page.getByRole('button', { name: 'Reintentar' }).click()
      await expect(page.getByTestId('advice')).toContainText('Se ve oscura')
      expect(ids).toHaveLength(2)
      expect(ids[0]).toBe(ids[1])
      await page.unroute('**/fotos?*')
      if (isMobile(testInfo))
        await expect(page.getByRole('button', { name: 'Sacarla de nuevo' })).toBeVisible()
      await capture(page, `07-fotos-${name}`)

      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: 'Cambiar por otra' }).click()
      await (await chooser).setFiles(jpeg('mejor', await photo(`${run} ${first} b`)))
      await expect(page.getByText('Foto guardada.', { exact: true })).toBeVisible({
        timeout: 15_000,
      })
      await expect(page.getByTestId('owner-photo')).toHaveCount(1)
      for (const slot of rest) await addPhoto(page, slot, await photo(`${run} ${slot}`))
      if (scenario.privateSlot) {
        await addPhoto(page, scenario.privateSlot, await photo(`${run} placa`))
        await expect(page.getByText('No se publica: la ve solo el equipo')).toBeVisible()
      }
      await expect(page.getByTestId('photo-progress')).toHaveText(/^6 de 6/)
      await page.reload()
      await expect(page.getByTestId('photo-progress')).toHaveText(/^6 de 6/)
    })

    test('A4. sale, vuelve, revisa y envía', async ({ page }) => {
      const problems = watchConsole(page)
      await ownerSignIn(page, email)
      // A private thumbnail still loading when the session ends answers 401, as it should.
      await expect(page.getByTestId('listing-state')).toBeVisible()
      await page.waitForLoadState('networkidle')
      await page.getByRole('button', { name: 'Salir' }).click()
      await expect(page).toHaveURL(/salida=1/)
      await page.goto(listingUrl)
      await expect(page).toHaveURL(/\/cuenta\/ingresar\?siguiente=/)
      await page.getByLabel('Correo').fill(email)
      await page.getByLabel(/^Contraseña/).fill(PASSWORD)
      await page.locator('main').getByRole('button', { name: 'Ingresar' }).click()
      await expect(page).toHaveURL(new RegExp(`${listingUrl}$`)) // back to the same draft
      await expect(page.getByRole('heading', { name: /¿Cuánto pedís/ })).toBeVisible()

      await page.getByLabel(/Precio que pedís/).fill('240.000.000')
      await page.getByRole('checkbox', { name: /Mostrar el precio/ }).check()
      await page.getByRole('button', { name: /^Usar:/ }).click()
      await expect(page.getByLabel(/^Título/)).toHaveValue(new RegExp(`^${scenario.category}`))
      await page.getByLabel(/^Título/).fill(title)
      await page.getByRole('button', { name: 'Armarla con lo que ya respondí' }).click()
      await expect(page.getByLabel(/^Descripción/)).toHaveValue(/Medellín, Antioquia/)
      await saved(page)
      await healthy(page, 'precio')
      await page.getByRole('button', { name: 'Continuar' }).click()

      await expect(page.getByTestId('asset-title')).toHaveText(title)
      await expect(page.getByTestId('asset-price')).toContainText('240.000.000')
      await expect(page.getByText('Lista para enviar')).toBeVisible()
      if (scenario.privateSlot)
        await expect(page.getByRole('img', { name: new RegExp('placa', 'i') })).toHaveCount(0)
      const send = page.getByRole('button', { name: 'Enviar a revisión' })
      await expect(send).toBeDisabled()
      await page.getByRole('checkbox', { name: /Soy el propietario/ }).check()
      await healthy(page, 'vista previa')
      await capture(page, `08-vista-previa-${name}`)
      await send.click()
      await expect(page.getByTestId('submission-confirmation')).toBeVisible()
      reference = await page
        .getByTestId('submission-confirmation')
        .locator('strong')
        .first()
        .innerText()
      expect(reference).toMatch(/^(TLV|VEH)-\d+$/)
      await expect(page.getByTestId('listing-state')).toHaveText('En revisión')
      await healthy(page, 'envío')
      if (name === 'maquinaria') await capture(page, '09-envio-exitoso')
      expect(problems).toEqual([])
    })

    test('B1. el equipo pide correcciones puntuales', async ({ page }) => {
      await staffSignIn(page)
      await page.goto('/admin/moderacion?orden=recientes')
      await expect(page.getByTestId('moderation-queue')).toContainText(title)
      await healthy(page, 'bandeja')
      if (name === 'maquinaria') await capture(page, '10-bandeja-moderacion')
      await page.getByRole('link', { name: title }).click()
      await expect(page.getByRole('region', { name: 'Propietario' })).toContainText(email)
      if (scenario.privateSlot)
        await expect(page.getByText('Privada: no se publica')).toHaveCount(1)
      await healthy(page, 'detalle de revisión')
      const form = page.getByTestId('corrections-form')
      await form.getByRole('button', { name: 'Pedir correcciones' }).click()
      await expect(form.getByRole('alert')).toBeVisible()
      await form.getByLabel(/1\. Qué hay que corregir/).selectOption({ label: scenario.corrected })
      await form.getByLabel('Qué le pedís').fill('No se leen los números. Acercate un poco más.')
      await form.getByRole('button', { name: 'Agregar otro punto' }).click()
      await form.getByLabel(/2\. Qué hay que corregir/).selectOption('field:description')
      await form.getByLabel('Qué le pedís').nth(1).fill('Contá para qué se usó en el último año.')
      await form.getByLabel(/Nota interna/).fill(`NOTA-INTERNA-${run}`)
      await form.getByRole('button', { name: 'Pedir correcciones' }).click()
      await expect(page.getByTestId('workflow')).toContainText('Hay que corregir')
    })

    test('A5. la propietaria corrige lo pedido y reenvía', async ({ page }) => {
      await ownerSignIn(page, email)
      await expect(page.getByTestId('listing-state')).toHaveText('Con correcciones pendientes')
      if (name === 'maquinaria') await capture(page, '02-portal')
      await page.getByRole('link', { name: 'Ver y corregir' }).click()
      const corrections = page.getByTestId('corrections')
      await expect(corrections).toContainText('El equipo te pide 2 correcciones')
      expect(await page.content()).not.toContain('NOTA-INTERNA')
      await healthy(page, 'correcciones')
      await capture(page, `11-correcciones-${name}`)
      await expect(page.getByTestId('missing-list')).toContainText('2 correcciones')

      await corrections.getByRole('button', { name: /Ir a corregir: Foto/ }).click()
      await expect(page.locator('#slot-title')).toHaveText(scenario.corrected)
      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: 'Cambiar por otra' }).click()
      await (await chooser).setFiles(jpeg('nueva', await photo(`${run} corregida`)))
      await expect(corrections).toContainText('El equipo te pide una corrección')
      await corrections.getByRole('button', { name: /Ir a corregir: Descripción/ }).click()
      const description = page.getByLabel(/^Descripción/)
      await expect(description).toBeFocused()
      await description.fill('Se usó en obra liviana durante el último año.')
      await expect(corrections).toContainText('Resolviste todo')
      await stepLink(page, 'Revisar y enviar')
      await page.getByRole('checkbox', { name: /Soy el propietario/ }).check()
      await page.getByRole('button', { name: 'Volver a enviar' }).click()
      await expect(page.getByTestId('submission-confirmation')).toBeVisible()
    })

    test('B2. el equipo aprueba, autoriza y publica', async ({ page, browser }) => {
      await staffSignIn(page)
      await page.goto('/admin/moderacion?orden=recientes')
      await page.getByRole('link', { name: title }).click()
      const workflow = page.getByTestId('workflow')
      const step = async (button: string, result: string) => {
        await workflow.getByRole('button', { name: button, exact: true }).click()
        await expect(workflow.getByRole('status')).toContainText(result)
      }
      await step('Aprobar versión', 'Todavía no es pública')
      const visitor = await (await browser.newContext()).newPage()
      await visitor.goto(`${scenario.path}?q=${run}`)
      await expect(visitor.getByText('Nada coincide con esa búsqueda')).toBeVisible()
      await workflow.getByLabel(/Referencia del acuerdo/).fill(`ACUERDO-SINTETICO-${run}`)
      await step('Registrar autorización', 'registrada')
      await step('Publicar', 'Publicado')
      await capture(page, `12-publicacion-aprobada-${name}`)
      await visitor.reload()
      await visitor.getByRole('link', { name: title }).click()
      await expect(visitor.getByTestId('asset-title')).toHaveText(title)
      publicPath = new URL(visitor.url()).pathname
      const html = await visitor.content()
      for (const secret of [
        email,
        'De Prueba',
        '3000000101',
        'ACUERDO',
        'NOTA-INTERNA',
        'asset-drafts',
      ])
        expect(html, secret).not.toContain(secret)
      await expect(visitor.getByText(/Placa de identificación/)).toHaveCount(0)
      const image = await visitor
        .locator('figure img')
        .first()
        .evaluate((i: HTMLImageElement) => i.src)
      expect(
        (await sharp(await (await visitor.request.get(image)).body()).metadata()).exif,
      ).toBeUndefined()
      await visitor.context().close()
    })

    test('C1. un comprador consulta sin crear cuenta; queda guardado una sola vez', async ({
      page,
    }) => {
      const problems = watchConsole(page)
      await page.goto(publicPath)
      const panel = page.locator('#consultar')
      await panel.getByRole('button', { name: 'Enviar consulta' }).click()
      await expect(page.locator('#inquiry-phone-error')).toBeVisible()
      await expect(page.locator('#inquiry-consent-error')).toBeVisible()
      await healthy(page, 'ficha con consulta')
      await expect(panel.getByRole('link', { name: /WhatsApp/ })).toHaveCount(0) // stored first
      await page.reload()
      await panel.getByLabel(/Qué necesitás/).selectOption('visit')
      await panel.getByLabel(/Tu nombre/).fill(`Comprador ${run}`)
      await panel.getByLabel(/^Celular/).fill(`31${String(Date.now()).slice(-8)}`)
      await panel.getByLabel(/Mensaje/).fill('¿Se puede ver el sábado?')
      await panel.getByRole('checkbox').check()
      await capture(page, `13-ficha-publica-${name}`)
      await panel.getByRole('button', { name: 'Enviar consulta' }).dblclick()
      const received = page.getByTestId('inquiry-received')
      await expect(received).toBeVisible()
      await expect(page.getByTestId('inquiry-reference')).toHaveText(/^CON-\d{5,}$/)
      await healthy(page, 'consulta recibida')
      if (name === 'maquinaria') await capture(page, '14-consulta-recibida')
      await expect(received.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
        'href',
        new RegExp(`^https://wa\\.me/573000000000\\?text=.*${reference}`),
      )
      const staff = await api('personal.demo@tlv.test')
      const { data } = await staff(`lead_inbox?name=eq.Comprador%20${run}&select=status,interest`)
      expect(data).toEqual([{ status: 'new', interest: 'visit' }])
      expect(problems).toEqual([])
    })

    test('C2. el equipo la ve, anota, contacta y archiva', async ({ page }) => {
      await staffSignIn(page)
      await expect(page.getByTestId('pending-work')).toContainText('Consultas nuevas')
      await page.goto(`/admin/consultas?estado=nuevas&activo=${reference}`)
      await expect(page.getByTestId('leads').getByRole('listitem')).toHaveCount(1)
      await healthy(page, 'consultas')
      if (name === 'maquinaria') {
        await page.goto('/admin/consultas')
        await capture(page, '15-bandeja-comercial')
      }
      await page.getByRole('link', { name: `Comprador ${run}` }).click()
      await page.getByLabel(/Agregar una nota/).fill('Prefiere la mañana.')
      await page.getByRole('button', { name: 'Guardar la nota' }).click()
      await expect(page.getByTestId('notes')).toContainText('Prefiere la mañana.')
      await expect(page.getByLabel(/Agregar una nota/)).toHaveValue('')
      await page.getByRole('button', { name: 'Ya hablé con la persona' }).click()
      await expect(page.getByTestId('lead-status')).toHaveText('Contactada')
      await healthy(page, 'consulta')
      if (name === 'maquinaria') await capture(page, '16-consulta-detalle')
      await page.getByRole('button', { name: 'Archivar' }).click()
      await expect(page.getByTestId('lead-status')).toHaveText('Archivada')
    })

    test('A6. la propietaria la ve publicada y propone un cambio', async ({ page }) => {
      await ownerSignIn(page, email)
      await expect(page.getByTestId('listing-state')).toHaveText('Publicada')
      await page.goto(listingUrl)
      await page.getByRole('button', { name: 'Proponer cambios' }).click()
      await expect(page.getByTestId('listing-state')).toHaveText(
        'Publicada, con cambios sin enviar',
      )
      await page.getByRole('button', { name: 'Descartar estos cambios' }).click()
      await page.getByRole('button', { name: 'Sí, descartar' }).click()
      await expect(page.getByText('Descartaste el borrador.')).toBeVisible()
      await expect(page.getByTestId('listing-state')).toHaveText('Publicada')
      await page.goto('/cuenta/perfil')
      await expect(page.getByLabel(/^Celular/)).toHaveValue('3000000101')
      await healthy(page, 'perfil')
    })
  })
}
