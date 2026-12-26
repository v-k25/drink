// The venue form's fields and rules, shared by the form and its server action. Pure: no I/O. The limits match the table's checks.

export const FIELDS = ['venue', 'area', 'name', 'phone', 'note'] as const
export type Field = typeof FIELDS[number]
export type Values = Record<Field, string>
export type Errors = Partial<Record<Field | 'consent', string>>

export const MAX_LENGTH: Record<Field, number> = { venue: 120, area: 80, name: 120, phone: 24, note: 500 }

// "+91 98290-12345" → "+919829012345"
export const cleanPhone = (phone: string) => phone.replace(/[\s().-]/g, '')

export function checkEnquiry(values: Values, consent: boolean): Errors {
  const errors: Errors = {}
  const need = (field: Field, message: string) => { if (!values[field].trim()) errors[field] = message }
  need('venue', 'Enter your venue’s name.')
  need('area', 'Enter the area.')
  need('name', 'Enter your name.')
  if (!/^\+?[0-9]{10,15}$/.test(cleanPhone(values.phone))) errors.phone = 'Enter a phone number with at least 10 digits.'
  for (const field of FIELDS) if (values[field].trim().length > MAX_LENGTH[field]) errors[field] = `Keep this under ${MAX_LENGTH[field]} characters.`
  if (!consent) errors.consent = 'We need your agreement to contact you.'
  return errors
}
