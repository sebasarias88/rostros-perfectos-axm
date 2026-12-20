import { createFileRoute, useRouter } from '@tanstack/react-router'
import { GraduationCap, Plus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextArea, TextField } from '#/components/Field'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { Switch } from '#/components/ui/Switch'
import { formatCop } from '#/lib/format'
import { methodOptions } from '#/lib/labels'
import { bogotaToUtc, fmt, todayBogota } from '#/lib/time'
import { addEdition, addEnrollmentPayment, enrollStudent, getAcademy, saveCourse, setEnrollmentStatus } from '#/server/panel/academy'
import { getPanelUser } from '#/server/session'

export const Route = createFileRoute('/panel/_app/academia')({
  loader: async () => ({ data: await getAcademy(), me: await getPanelUser() }),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Academia · Panel' }] }),
  component: AcademyPage,
})

type Data = Awaited<ReturnType<typeof getAcademy>>
type Course = Data['courses'][number]
type Edition = Data['editions'][number]
type Student = Data['students'][number]

const statusLabels: Record<Student['status'], string> = {
  interested: 'Interesada',
  reserved: 'Cupo reservado',
  paid: 'Pagado',
  completed: 'Certificada',
  cancelled: 'Cancelada',
}

function AcademyPage() {
  const { data, me } = Route.useLoaderData()
  const isOwner = me?.role === 'owner'
  const [editing, setEditing] = useState<Course | 'new' | null>(null)
  const [newEdition, setNewEdition] = useState<Course | null>(null)
  const [enrolling, setEnrolling] = useState<{ edition: Edition; course: Course } | null>(null)
  const [paying, setPaying] = useState<Student | null>(null)
  const today = todayBogota()
  const pendingTotal = data.students
    .filter((s) => s.status !== 'cancelled')
    .reduce((a, s) => a + Math.max(0, s.totalCop - Number(s.paidCop)), 0)

  return (
    <>
      <PageHeader
        title="Academia"
        subtitle={`${data.courses.length} cursos · ${formatCop(pendingTotal)} por cobrar a alumnas`}
        actions={
          isOwner && (
            <Button onClick={() => setEditing('new')}>
              <Plus size={17} /> Nuevo curso
            </Button>
          )
        }
      />
      {data.courses.length === 0 ? (
        <EmptyState title="Sin cursos" text="Crea tu primer curso para abrir grupos e inscribir alumnas." />
      ) : (
        <div className="grid gap-6">
          {data.courses.map((c) => {
            const editions = data.editions.filter((e) => e.courseId === c.id)
            return (
              <Card key={c.id} className="grid gap-5">
                <div className="flex flex-wrap items-start gap-4">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-cherry-soft text-cherry">
                    <GraduationCap size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="flex flex-wrap items-center gap-2 font-display text-[22px]">
                      {c.name}
                      {c.needsReview && <Badge tone="amber">Por confirmar</Badge>}
                      {!c.isPublic && <Badge>Oculto en la web</Badge>}
                    </h2>
                    <p className="text-[15px] text-wine-soft">
                      {c.durationDays} {c.durationDays === 1 ? 'día' : 'días'} · {c.priceCop ? formatCop(c.priceCop) : 'Precio a consultar'}
                      {c.includesKit && ' · incluye kit'}
                    </p>
                  </div>
                  {isOwner && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" onClick={() => setEditing(c)}>
                        Editar
                      </Button>
                      <Button variant="outline" onClick={() => setNewEdition(c)}>
                        <Plus size={16} /> Abrir grupo
                      </Button>
                    </div>
                  )}
                </div>
                {editions.length === 0 ? (
                  <p className="rounded-[16px] bg-cherry-soft px-4 py-3 text-[15px] text-wine-soft">Aún no hay grupos abiertos para este curso.</p>
                ) : (
                  <div className="grid gap-4">
                    {editions.map((e) => {
                      const students = data.students.filter((s) => s.editionId === e.id)
                      const active = students.filter((s) => s.status !== 'cancelled').length
                      const past = e.startsOn < today
                      return (
                        <section key={e.id} className="rounded-[18px] border border-line p-4">
                          <div className="mb-3 flex flex-wrap items-center gap-3">
                            <h3 className="font-semibold">Inicia {fmt.long(bogotaToUtc(e.startsOn, 720))}</h3>
                            <Badge tone={active >= e.seats ? 'red' : 'green'}>
                              {active}/{e.seats} cupos
                            </Badge>
                            {past && <Badge>Ya inició</Badge>}
                            <span className="flex-1" />
                            <Button variant="outline" disabled={active >= e.seats} onClick={() => setEnrolling({ edition: e, course: c })}>
                              <UserPlus size={16} /> Inscribir
                            </Button>
                          </div>
                          {students.length === 0 ? (
                            <p className="text-[14px] text-muted">Sin alumnas inscritas.</p>
                          ) : (
                            <ul className="divide-y divide-line">
                              {students.map((s) => (
                                <StudentRow key={s.id} s={s} onPay={() => setPaying(s)} />
                              ))}
                            </ul>
                          )}
                        </section>
                      )
                    })}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
      {editing && <CourseDialog key={editing === 'new' ? 'new' : editing.id} course={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {newEdition && <EditionDialog course={newEdition} onClose={() => setNewEdition(null)} />}
      {enrolling && <EnrollDialog {...enrolling} onClose={() => setEnrolling(null)} />}
      {paying && <EnrollmentPaymentDialog student={paying} onClose={() => setPaying(null)} />}
    </>
  )
}

function StudentRow({ s, onPay }: { s: Student; onPay: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const paid = Number(s.paidCop)
  const owed = Math.max(0, s.totalCop - paid)
  async function change(status: string) {
    setBusy(true)
    try {
      await setEnrollmentStatus({ data: { id: s.id, status: status as Student['status'] } })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
        <p className="font-semibold">{s.clientName}</p>
        <p className="text-[14px] text-wine-soft">
          Pagado {formatCop(paid)} de {formatCop(s.totalCop)}
          {owed > 0 && s.status !== 'cancelled' && <span className="text-cherry"> · debe {formatCop(owed)}</span>}
        </p>
      </div>
      <div className="w-48">
        <Select
          hideLabel
          label={`Estado de ${s.clientName}`}
          value={s.status}
          loading={busy}
          onChange={change}
          options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
        />
      </div>
      {owed > 0 && s.status !== 'cancelled' && (
        <Button variant="outline" onClick={onPay}>
          Registrar pago
        </Button>
      )}
    </li>
  )
}

function CourseDialog({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({
    name: course?.name ?? '',
    shortDescription: course?.shortDescription ?? '',
    description: course?.description ?? '',
    durationDays: String(course?.durationDays ?? 1),
    priceCop: course?.priceCop ? String(course.priceCop) : '',
    includesKit: course?.includesKit ?? false,
    isPublic: course?.isPublic ?? true,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: 'name' | 'shortDescription' | 'description' | 'durationDays' | 'priceCop') => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }))
  async function save() {
    setBusy(true)
    setError(null)
    try {
      const price = Number(f.priceCop.replace(/\D/g, ''))
      await saveCourse({
        data: {
          id: course?.id,
          name: f.name,
          shortDescription: f.shortDescription,
          description: f.description.trim() || null,
          durationDays: Number(f.durationDays.replace(/\D/g, '') || 1),
          priceCop: price || null,
          includesKit: f.includesKit,
          isPublic: f.isPublic,
        },
      })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={course ? 'Editar curso' : 'Nuevo curso'}>
      <div className="grid gap-4">
        <TextField label="Nombre del curso" value={f.name} onChange={set('name')} />
        <TextField label="Resumen corto" value={f.shortDescription} onChange={set('shortDescription')} hint="Se ve en la web, máximo 160 letras" />
        <TextArea label="Qué aprenden (opcional)" value={f.description} onChange={set('description')} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Duración (días)" inputMode="numeric" value={f.durationDays} onChange={set('durationDays')} />
          <TextField label="Precio (COP)" inputMode="numeric" value={f.priceCop} onChange={set('priceCop')} hint="Vacío = a consultar" />
        </div>
        <label className="flex items-center justify-between gap-4">
          <span>Incluye kit de trabajo</span>
          <Switch label="Incluye kit" checked={f.includesKit} onChange={(v) => setF((x) => ({ ...x, includesKit: v }))} />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>Mostrar en la web</span>
          <Switch label="Mostrar en la web" checked={f.isPublic} onChange={(v) => setF((x) => ({ ...x, isPublic: v }))} />
        </label>
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}

function EditionDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const router = useRouter()
  const [startsOn, setStartsOn] = useState(todayBogota())
  const [seats, setSeats] = useState('4')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    setBusy(true)
    try {
      await addEdition({ data: { courseId: course.id, startsOn, seats: Number(seats.replace(/\D/g, '') || 1) } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`Nuevo grupo · ${course.name}`}>
      <div className="grid gap-4">
        <TextField label="Fecha de inicio" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
        <TextField label="Cupos" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Abrir grupo
        </Button>
      </div>
    </Dialog>
  )
}

function EnrollDialog({ edition, course, onClose }: { edition: Edition; course: Course; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({ fullName: '', phone: '', totalCop: course.priceCop ? String(course.priceCop) : '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    setBusy(true)
    setError(null)
    try {
      await enrollStudent({ data: { editionId: edition.id, fullName: f.fullName, phone: f.phone, totalCop: Number(f.totalCop.replace(/\D/g, '') || 0) } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`Inscribir alumna · ${course.name}`}>
      <div className="grid gap-4">
        <p className="text-[15px] text-wine-soft">Grupo que inicia {fmt.long(bogotaToUtc(edition.startsOn, 720))}. Si el celular ya existe, se usa la misma clienta.</p>
        <TextField label="Nombre completo" value={f.fullName} onChange={(e) => setF((x) => ({ ...x, fullName: e.target.value }))} />
        <TextField label="Celular" inputMode="tel" value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: e.target.value }))} />
        <TextField label="Valor total del curso (COP)" inputMode="numeric" value={f.totalCop} onChange={(e) => setF((x) => ({ ...x, totalCop: e.target.value }))} />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Inscribir
        </Button>
      </div>
    </Dialog>
  )
}

function EnrollmentPaymentDialog({ student, onClose }: { student: Student; onClose: () => void }) {
  const router = useRouter()
  const owed = Math.max(0, student.totalCop - Number(student.paidCop))
  const [amount, setAmount] = useState(String(owed))
  const [method, setMethod] = useState<string>('cash')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    const n = Number(amount.replace(/\D/g, ''))
    if (!n) return setError('Escribe el valor')
    setBusy(true)
    try {
      await addEnrollmentPayment({ data: { enrollmentId: student.id, amountCop: n, method: method as never } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`Pago de ${student.clientName}`}>
      <div className="grid gap-4">
        <p className="text-[15px] text-wine-soft">Saldo pendiente: {formatCop(owed)}. Puede pagar por cuotas.</p>
        <TextField label="Valor (COP)" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select
          label="Medio de pago"
          value={method}
          onChange={setMethod}
          options={methodOptions.filter((o) => o.value !== 'gift_card')}
        />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar pago
        </Button>
      </div>
    </Dialog>
  )
}
