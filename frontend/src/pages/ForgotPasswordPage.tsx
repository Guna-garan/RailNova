import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { forgotPassword } from '../services/account'
import { forgotSchema, type ForgotForm } from '../utils/schemas'

export function ForgotPasswordPage() {
  usePageTitle('Forgot your password')
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema) })

  async function onSubmit(v: ForgotForm) {
    setError('')
    try {
      const r = await forgotPassword(v.email)
      setSent(r.message)
      announce(r.message)
    } catch (e) {
      const m = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'
      setError(m); announce(m, 'assertive')
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-extrabold">Forgot your password?</h1>
      <p className="mt-2 text-muted">Enter your email address and we will send you a link to choose a new password.</p>
      {sent ? (
        <div className="card mt-8" role="status">
          <p className="text-lg font-semibold">{sent}</p>
          <p className="mt-2 text-muted">The link works once and expires in 60 minutes. Check your spam folder if it does not arrive.</p>
          <Link to="/login" className="btn btn-primary mt-6">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-6">
          {error && <p role="alert" className="rounded-2xl border-2 border-danger p-4 font-medium text-danger">{error}</p>}
          <TextField label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Sending' : 'Send me a link'}</button>
          <p className="text-muted"><Link to="/login" className="font-semibold text-brand underline">Back to sign in</Link></p>
        </form>
      )}
    </div>
  )
}
