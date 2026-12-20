import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { resetPassword } from '../services/account'
import { resetSchema, type ResetForm } from '../utils/schemas'

export function ResetPasswordPage() {
  usePageTitle('Choose a new password')
  const token = useSearchParams()[0].get('token') ?? ''
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [show, setShow] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResetForm>({ resolver: zodResolver(resetSchema) })

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold">This link is not valid</h1>
        <p className="mt-2 text-muted">Please ask for a new password reset link.</p>
        <Link to="/forgot-password" className="btn btn-primary mt-6">Ask for a new link</Link>
      </div>
    )
  }

  async function onSubmit(v: ResetForm) {
    setError('')
    try {
      await resetPassword(token, v.newPassword)
      setDone(true)
      announce('Your password has been changed. You can sign in now.')
    } catch (e) {
      const m = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'
      setError(m); announce(m, 'assertive')
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold">Password changed</h1>
        <p className="mt-2 text-muted">Your password has been changed and you have been signed out everywhere. Sign in with your new password.</p>
        <Link to="/login" className="btn btn-primary mt-6">Sign in</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-extrabold">Choose a new password</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-6">
        {error && (
          <p role="alert" className="rounded-2xl border-2 border-danger p-4 font-medium text-danger">
            {error} <Link to="/forgot-password" className="underline">Ask for a new link</Link>
          </p>
        )}
        <TextField
          label="New password"
          hint="At least 10 characters, with a letter and a number."
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          error={errors.newPassword?.message}
          action={<button type="button" className="btn btn-secondary" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>}
          {...register('newPassword')}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Saving' : 'Change my password'}</button>
      </form>
    </div>
  )
}
