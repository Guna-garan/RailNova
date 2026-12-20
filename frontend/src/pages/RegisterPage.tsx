import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { TextField } from '../components/TextField'
import { UiverseButton } from '../components/UiverseButton'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { useAuth } from '../store/auth'
import { registerSchema, type RegisterForm } from '../utils/schemas'

export function RegisterPage() {
  usePageTitle('Create account')
  const { register: signUp, status } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState('')
  const [show, setShow] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) })

  if (status === 'signedIn') return <Navigate to="/dashboard" replace />

  async function onSubmit(values: RegisterForm) {
    setFormError('')
    try {
      await signUp(values.fullName, values.email, values.password)
      announce('Your account is ready and you are signed in.')
      navigate('/dashboard', { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) {
        for (const [field, message] of Object.entries(e.fieldErrors)) {
          if (field === 'fullName' || field === 'email' || field === 'password') setError(field, { message })
        }
      }
      const message = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'
      setFormError(message)
      announce(message, 'assertive')
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-extrabold">Create your account</h1>
      <p className="mt-2 text-muted">Save your details once and book faster every time.</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-6">
        {formError && <p role="alert" className="rounded-lg border-2 border-danger p-4 font-medium text-danger">{formError}</p>}
        <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <TextField label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField
          label="Password"
          hint="At least 10 characters, with a letter and a number."
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          error={errors.password?.message}
          action={<button type="button" className="btn btn-secondary" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>}
          {...register('password')}
        />
        <UiverseButton type="submit" size="md" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating your account' : 'Create account'}</UiverseButton>
      </form>
      <p className="mt-6 text-muted">Already have an account? <Link to="/login" className="font-semibold text-brand underline">Sign in</Link></p>
    </div>
  )
}
