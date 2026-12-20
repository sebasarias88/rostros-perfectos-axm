const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

/** 120000 → "$ 120.000" */
export function formatCop(value: number) {
  return cop.format(value)
}

/** Public price label: "Desde $ 70.000", "$ 120.000" or "Consultar". */
export function priceLabel(priceCop: number | null, isFrom: boolean) {
  if (priceCop == null) return 'Consultar precio'
  return `${isFrom ? 'Desde ' : ''}${formatCop(priceCop)}`
}

/** 75 → "1 h 15 min" */
export function formatDuration(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}
