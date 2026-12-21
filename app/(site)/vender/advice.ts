/** Opens WhatsApp with an editable message. It stores nothing and is not a request until it is sent. */
export const adviceUrl = (number: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent('Hola, quiero que me ayuden a vender un activo.')}`
