# Recorridos de usuario

**RFC:** RFC-001 · Personas definidas en [product-vision](product-vision.md#4-personas). Cada recorrido muestra el estado actual (V5) y el propuesto, y marca dónde se emite cada evento.

## 1. Propietario que quiere vender (P1, P2)

### Hoy (V5)

```mermaid
sequenceDiagram
  actor P as Propietario
  participant W as Sitio V5
  participant WA as WhatsApp
  participant M as Mariano
  P->>W: Llega desde una red social o búsqueda
  W->>P: Portada con 10 tarjetas
  P->>W: Completa el formulario (5 campos)
  W-->>W: contact_intent (si hubo consentimiento)
  W->>WA: Abre wa.me con el mensaje armado
  alt Presiona «Enviar»
    WA->>M: Mensaje en el chat
    M->>P: Responde cuando puede
  else Cierra WhatsApp
    Note over P,M: El contacto se pierde sin rastro
  end
```

### Propuesto

```mermaid
sequenceDiagram
  actor P as Propietario
  participant S as Sitio
  participant API as Servidor
  participant DB as Base de datos
  participant A as Administración
  participant WA as WhatsApp
  P->>S: Llega a «Vender» (o a la portada → «Quiero vender»)
  S->>P: Proceso, condiciones vigentes y «cuánto recibirías»
  P->>S: Formulario corto (tipo de activo, marca/modelo, ubicación, nombre, WhatsApp, autorización)
  S->>API: Envío del formulario
  API->>DB: Crea lead (seller) + constancia de autorización
  API-->>API: lead_received
  API->>P: Confirmación en pantalla + botón «Continuar por WhatsApp» con mensaje y referencia
  P->>WA: (Opcional) Envía fotos por el chat
  A->>DB: Mariano ve el lead nuevo, lo contacta y lo califica
  A-->>A: qualified_lead
  A->>DB: Crea propietario + activo + acuerdo
  A-->>A: customer_signed (al firmar)
  A->>DB: Sube media, redacta la ficha, publica
```

**Momentos de la verdad:** ver lo que va a recibir antes de hablar con nadie; recibir respuesta rápida; ver su activo publicado con calidad.

| Paso | Fricción actual | Mejora |
|---|---|---|
| Entender condiciones | Dos redacciones de comisión | Una sola fuente de condiciones, administrable |
| Dejar datos | Si no envía en WhatsApp, se pierde | Se guarda antes de abrir WhatsApp |
| Seguimiento | Depende de la memoria | Bandeja con estados y fecha de próximo contacto |
| Ver su publicación | Solo si se edita el CSV | Publicación desde la administración en el celular |

## 2. Comprador (P3, P4)

### Propuesto

```mermaid
flowchart TD
  A[Llega desde Marketplace, Instagram, TikTok o búsqueda<br/>con enlace a una ficha] --> B[Ficha del activo]
  B --> C{¿Le interesa?}
  C -- Sí --> D[«Consultar» o «Agendar visita»]
  D --> E[Formulario corto: nombre, WhatsApp, mensaje opcional, autorización]
  E --> F[Servidor: lead de compra vinculado a la publicación<br/>lead_received]
  F --> G[Confirmación + continuar por WhatsApp con referencia TLV-xxx]
  C -- No del todo --> H[Catálogo con filtros]
  H --> B
  C -- No encuentra --> I[«Decinos qué buscás»: lead de búsqueda]
  I --> F
  G --> J[Administración: negociación abierta]
  J --> K[visit_scheduled]
  K --> L[Oferta / negociación]
  L --> M[machine_sold o cierre como perdida]
```

**Notas:**
- El enlace que se comparte en cada canal es **la ficha**, con parámetros de canal (`?src=instagram`), de modo que el origen se registre en el servidor aunque no haya consentimiento de cookies (dato de primera parte, sin identificadores publicitarios; confirmar con el abogado, D-LEG-02).
- El botón de WhatsApp directo se mantiene para quien no quiere formularios: en ese caso el *lead* lo registra el administrador manualmente desde el chat (registro rápido en la bandeja).
- Estado `reservada`: el comprador puede anotarse como interesado en espera; estado `vendida`: se ofrecen similares.

## 3. Administrador (P5)

```mermaid
flowchart LR
  subgraph Diario
    A[Abre el panel en el celular] --> B[Bandeja: leads nuevos y seguimientos de hoy]
    B --> C[Contacta por WhatsApp desde el lead]
    C --> D[Cambia estado: contactado / calificado / descartado]
    D --> E[Agenda próximo contacto]
  end
  subgraph Por_activo[Por activo]
    F[Crea propietario y activo] --> G[Registra acuerdo y cargos]
    G --> H[Sube fotos y video]
    H --> I[Redacta ficha + copys por canal]
    I --> J[Publica en el sitio]
    J --> K[Publica a mano en cada red y pega la URL externa]
  end
  subgraph Cierre
    L[Negociación aceptada] --> M[Registra venta con precio real]
    M --> N[Comisión calculada según el acuerdo]
    N --> O[Registra pagos]
  end
```

**Tareas frecuentes que deben resolverse en menos de un minuto desde el celular:** ver *leads* nuevos, registrar un contacto que llegó directo por WhatsApp, cambiar el estado de una publicación (disponible → reservada → vendida), copiar el texto de una publicación para una red.

## 4. Recorridos diferidos

| Recorrido | Por qué se difiere | Tratamiento en el MVP |
|---|---|---|
| Aspirante a vendedor asociado | Sin modelo de colaboración ni revisión legal (BR-09, D-LEG-11) | Página retirada; sin formulario. |
| Lista de espera de la academia | Sin producto | Página retirada o reducida a un formulario genérico de interés, si Mariano lo pide (D-PRD-02). |
| Importación | Requiere estructura jurídica (BR-10) | Contenido diferido. |
