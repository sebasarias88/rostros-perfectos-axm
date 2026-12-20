import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { LipMark } from '#/components/LipMark'
import { authClient } from '#/lib/auth-client'
import { getPanelUser, needsSetup } from '#/server/session'

export const Route = createFileRoute('/panel/login')({
  beforeLoad: async () => {
    if (await needsSetup()) throw redirect({ to: '/panel/configurar' })
    if (await getPanelUser()) throw redirect({ to: '/panel' })
  },
  head: () => ({ meta: [{ title: 'Ingresar · Panel' }, { name: 'robots', content: 'noindex' }] }),
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const res = await authClient.signIn.email({ email, password })
    if (res.error) {
      setError('Correo o contraseña incorrectos.')
      setLoading(false)
      return
    }
    await navigate({ to: '/panel' })
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-cherry-soft px-5">
      <form onSubmit={submit} className="w-full max-w-[420px] rounded-[28px] bg-white p-8 shadow-[0_30px_60px_-30px_rgba(58,10,22,0.3)]">
        <div className="mb-8 flex items-center gap-2.5">
          <LipMark />
          <span className="font-display text-xl">Rostros Perfectos</span>
        </div>
        <h1 className="font-display text-3xl">Ingresar al panel</h1>
        <div className="mt-7 grid gap-5">
          <TextField label="Correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <TextField label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
          <Button type="submit" loading={loading} className="w-full">
            Ingresar
          </Button>
        </div>
      </form>
    </main>
  )
}
