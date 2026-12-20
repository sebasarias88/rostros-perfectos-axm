export const statusLabels: Record<string, string> = {
  pending: 'Por confirmar',
  confirmed: 'Confirmada',
  in_progress: 'En curso',
  completed: 'Realizada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
}

export const statusTone: Record<string, 'red' | 'wine' | 'neutral' | 'green' | 'amber'> = {
  pending: 'amber',
  confirmed: 'red',
  in_progress: 'wine',
  completed: 'green',
  cancelled: 'neutral',
  no_show: 'neutral',
}

export const methodLabels: Record<string, string> = {
  cash: 'Efectivo',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  transfer: 'Transferencia',
  card: 'Tarjeta',
  gift_card: 'Bono de regalo',
  other: 'Otro',
}

export const methodOptions = Object.entries(methodLabels).map(([value, label]) => ({ value, label }))

export const reminderLabels: Record<string, string> = {
  confirmation: 'Confirmación',
  day_before: 'Cita mañana',
  touch_up: 'Retoque',
  birthday: 'Cumpleaños',
  win_back: 'Te extrañamos',
  deposit: 'Abono',
}

export const weekdays = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
