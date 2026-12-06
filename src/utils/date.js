import moment from 'moment'

export const formatDate = (value, format = 'YYYY-MM-DD HH:mm') => {
  if (!value) return '—'
  const parsed = moment(value)
  return parsed.isValid() ? parsed.format(format) : value
}
