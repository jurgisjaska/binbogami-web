export const formatUserName = (user) => {
  if (!user) return ''
  if (typeof user === 'string') return user.trim()

  const fullName = [user.name, user.surname].filter(Boolean).join(' ').trim()
  return fullName || user.email || ''
}
