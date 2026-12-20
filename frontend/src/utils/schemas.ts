import { z } from 'zod'

const email = z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
})

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(120, 'Name must be 120 characters or fewer.'),
  email,
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(72, 'Password must be 72 characters or fewer.')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Password must include a letter and a number.'),
})

export const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(120, 'Name must be 120 characters or fewer.'),
  phone: z.string().trim().regex(/^$|^[0-9+ ()-]{7,20}$/, 'Enter a valid phone number.'),
})

export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>
export type ProfileForm = z.infer<typeof profileSchema>

export const GENDERS = [{ value: 'F', label: 'Female' }, { value: 'M', label: 'Male' }, { value: 'O', label: 'Other' }]
export const BERTHS = [
  { value: 'NONE', label: 'No preference' }, { value: 'LOWER', label: 'Lower' }, { value: 'MIDDLE', label: 'Middle' },
  { value: 'UPPER', label: 'Upper' }, { value: 'SIDE_LOWER', label: 'Side lower' }, { value: 'SIDE_UPPER', label: 'Side upper' },
]

export const passengerSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter the passenger’s full name.').max(120, 'Name must be 120 characters or fewer.'),
  age: z.string().trim().min(1, 'Enter the passenger’s age.').regex(/^\d{1,3}$/, 'Enter the age as a whole number.')
    .refine((v) => Number(v) <= 120, 'Enter a valid age.'),
  gender: z.string().refine((v) => GENDERS.some((g) => g.value === v), 'Choose a gender.'),
  berthPreference: z.string(),
})

export interface PassengerForm { fullName: string; age: string; gender: string; berthPreference: string }

/** Returns messages keyed like `0-fullName`, so each message can be tied to its field. */
export function validatePassengers(list: PassengerForm[]): Record<string, string> {
  const errors: Record<string, string> = {}
  list.forEach((p, i) => {
    const r = passengerSchema.safeParse(p)
    if (!r.success) for (const issue of r.error.issues) { const k = `${i}-${String(issue.path[0])}`; if (!errors[k]) errors[k] = issue.message }
  })
  return errors
}

export const forgotSchema = z.object({ email })

export const resetSchema = z.object({
  newPassword: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(72, 'Password must be 72 characters or fewer.')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Password must include a letter and a number.'),
})
export type ForgotForm = z.infer<typeof forgotSchema>
export type ResetForm = z.infer<typeof resetSchema>
