import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { useAuth } from '../store/auth'
import { loginSchema, type LoginForm } from '../utils/schemas'

export function LoginPage() {
  usePageTitle('Sign in')
  const { login, status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState('')
  const [show, setShow] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  if (status === 'signedIn') return <Navigate to="/dashboard" replace />

  const redirectTo = (location.state as { from?: string } | null)?.from

  async function onSubmit(values: LoginForm) {
    setFormError('')
    try {
      await login(values.email, values.password)
      announce('You are signed in.')
      navigate(redirectTo ?? '/dashboard', { replace: true })
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'
      setFormError(message)
      announce(message, 'assertive')
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-extrabold">Sign in</h1>
      <p className="mt-2 text-muted">{redirectTo ? 'Sign in to continue where you left off.' : 'Welcome back. Sign in to see your journeys.'}</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-6">
        {formError && <p role="alert" className="rounded-lg border-2 border-danger p-4 font-medium text-danger">{formError}</p>}
        <TextField label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField
          label="Password"
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          error={errors.password?.message}
          action={<button type="button" className="btn btn-secondary" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>}
          {...register('password')}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Signing you in' : 'Sign in'}</button>
      </form>
      <p className="mt-6"><Link to="/forgot-password" className="font-semibold text-brand underline">Forgot your password?</Link></p>
      <p className="mt-3 text-muted">New to RailNova? <Link to="/register" className="font-semibold text-brand underline">Create an account</Link></p>
    </div>
  )
}
