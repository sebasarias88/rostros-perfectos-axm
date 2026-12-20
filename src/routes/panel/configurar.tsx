import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { authClient } from '#/lib/auth-client'
import { createOwner, needsSetup } from '#/server/session'

/** First-run screen: only reachable while the panel has no account at all. */
export const Route = createFileRoute('/panel/configurar')({
  beforeLoad: async () => {
    if (!(await needsSetup())) throw redirect({ to: '/panel/login' })
  },
  head: () => ({ meta: [{ title: 'Configurar panel' }, { name: 'robots', content: 'noindex' }] }),
  component: SetupPage,
})

function SetupPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: 'Natalia Ortiz', email: '', password: '', confirm: '' })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (form.password.length < 10) return setError('La contraseña debe tener mínimo 10 caracteres.')
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden.')
    setLoading(true)
    setError(null)
    try {
      await createOwner({ data: { name: form.name, email: form.email, password: form.password } })
      await authClient.signIn.email({ email: form.email, password: form.password })
      await navigate({ to: '/panel' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta.')
      setLoading(false)
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  return (
    <main className="grid min-h-dvh place-items-center bg-cherry-soft px-5 py-10">
      <form onSubmit={submit} className="w-full max-w-[460px] rounded-[28px] bg-white p-8">
        <p className="eyebrow">Primer ingreso</p>
        <h1 className="mt-3 font-display text-3xl">Crea la cuenta de la dueña</h1>
        <p className="mt-2 text-wine-soft">Esta pantalla solo aparece una vez.</p>
        <div className="mt-7 grid gap-5">
          <TextField label="Nombre" value={form.name} onChange={set('name')} required />
          <TextField label="Correo" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
          <TextField label="Contraseña" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} hint="Mínimo 10 caracteres." required />
          <TextField label="Repite la contraseña" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />
          {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
          <Button type="submit" loading={loading} className="w-full">
            Crear cuenta y entrar
          </Button>
        </div>
      </form>
    </main>
  )
}
