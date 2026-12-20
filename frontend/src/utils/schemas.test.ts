import { describe, expect, it } from 'vitest'
import { loginSchema, profileSchema, registerSchema } from './schemas'

describe('registerSchema', () => {
  const ok = { fullName: 'Asha Raman', email: 'asha@example.com', password: 'Sleeper2024ok' }

  it('accepts a valid registration', () => {
    expect(registerSchema.safeParse(ok).success).toBe(true)
  })
  it('rejects short passwords with a plain message', () => {
    const r = registerSchema.safeParse({ ...ok, password: 'Short1' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].message).toBe('Password must be at least 10 characters.')
  })
  it('requires a letter and a number', () => {
    expect(registerSchema.safeParse({ ...ok, password: 'onlylettershere' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...ok, password: '1234567890123' }).success).toBe(false)
  })
  it('rejects invalid emails', () => {
    expect(registerSchema.safeParse({ ...ok, email: 'not-an-email' }).success).toBe(false)
  })
})

describe('loginSchema and profileSchema', () => {
  it('asks for missing login details', () => {
    const r = loginSchema.safeParse({ email: '', password: '' })
    expect(r.success).toBe(false)
  })
  it('allows an empty phone number but rejects junk', () => {
    expect(profileSchema.safeParse({ fullName: 'A', phone: '' }).success).toBe(true)
    expect(profileSchema.safeParse({ fullName: 'A', phone: 'abc' }).success).toBe(false)
  })
})
