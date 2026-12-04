import { z } from 'zod'
import type { ActionResult } from '@/lib/action-result'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

export const requiredText = (label: string, min = 1) =>
  z.string().trim().min(min, `${label} is required`)

export const requiredDate = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .trim()
    .refine(isValidIsoDate, `${label} must be a valid date`)

export const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || isValidIsoDate(value), 'Date must be a valid date')

export const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))

export const optionalEmail = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || z.string().email().safeParse(value).success, 'Enter a valid email address')

export const requiredEmail = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .trim()
    .email('Enter a valid email address')

export const optionalPassword = z
  .string()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || value.length >= 8, 'Password must be at least 8 characters')

export const requiredPassword = z
  .string({ message: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')

export const optionalId = z
  .union([z.literal(''), z.string().regex(/^\d+$/, 'Choose a valid option')])
  .optional()
  .transform((value) => (value ? Number(value) : null))

export const requiredId = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .regex(/^\d+$/, `Choose a valid ${label.toLowerCase()}`)
    .transform(Number)

export const positiveWholeNumber = (label: string, max: number) =>
  z
    .string({ message: `${label} is required` })
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform(Number)
    .refine((value) => value > 0 && value <= max, `${label} must be between 1 and ${max}`)

export function parseForm<Schema extends z.ZodType>(schema: Schema, formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return {
      ok: false as const,
      result: {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Please check the form and try again.',
      } satisfies ActionResult,
    }
  }
  return { ok: true as const, data: parsed.data as z.output<Schema> }
}

function extractPgErrorCode(error: unknown): string | null {
  let current: unknown = error
  for (let depth = 0; depth < 3 && typeof current === 'object' && current !== null; depth += 1) {
    if ('code' in current && typeof current.code === 'string') return current.code
    current = 'cause' in current ? current.cause : null
  }
  return null
}

export function databaseErrorResult(error: unknown, uniqueMessage: string): ActionResult {
  console.error('[v0] Database write failed:', error)
  const code = extractPgErrorCode(error)
  if (code === '23505') return { ok: false, message: uniqueMessage }
  if (code === '23503') return { ok: false, message: 'One of the selected references no longer exists.' }
  return { ok: false, message: 'Could not save. Check the values and try again.' }
}
