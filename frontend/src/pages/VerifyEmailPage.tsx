import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { verifyEmail } from '../services/account'

export function VerifyEmailPage() {
  usePageTitle('Confirm your email')
  const token = useSearchParams()[0].get('token') ?? ''
  const [state, setState] = useState<'working' | 'ok' | 'failed'>(token ? 'working' : 'failed')
  const [message, setMessage] = useState(token ? '' : 'This link is not valid.')
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true   // a link works once, so ask only once even if the page renders twice
    verifyEmail(token)
      .then(() => { setState('ok'); announce('Your email address is confirmed.') })
      .catch((e) => { setState('failed'); const m = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'; setMessage(m); announce(m, 'assertive') })
  }, [token])

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      {state === 'working' && <><h1 className="text-3xl font-extrabold">Confirming your email</h1><p role="status" className="mt-2 text-muted">One moment.</p></>}
      {state === 'ok' && <><h1 className="text-3xl font-extrabold">Email confirmed</h1><p className="mt-2 text-muted">Thank you. Your email address is confirmed.</p><Link to="/dashboard" className="btn btn-primary mt-6">Go to my dashboard</Link></>}
      {state === 'failed' && <><h1 className="text-3xl font-extrabold">We could not confirm your email</h1><p className="mt-2 text-muted">{message} Sign in and choose Resend from your dashboard to get a new link.</p><Link to="/login" className="btn btn-primary mt-6">Sign in</Link></>}
    </div>
  )
}
