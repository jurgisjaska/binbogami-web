export const USER_ROLE_ADMIN = 4
export const USER_ROLE_MANAGER = 5
export const USER_ROLE_OWNER = 6

export const USER_ROLES = {
  1: { label: 'Member', badgeClass: 'bg-secondary-lt' },
  2: { label: 'Read-only', badgeClass: 'bg-azure-lt' },
  3: { label: 'Billing', badgeClass: 'bg-cyan-lt' },
  4: { label: 'Admin', badgeClass: 'bg-orange-lt' },
  5: { label: 'Manager', badgeClass: 'bg-purple-lt' },
  6: { label: 'Owner', badgeClass: 'bg-primary-lt' }
}

const UNKNOWN_ROLE = { label: 'Unknown', badgeClass: 'bg-secondary-lt' }

export const isUserAdmin = (user) => Number(user?.role) >= USER_ROLE_ADMIN

export const formatUserName = (user) => {
  if (!user) return ''
  if (typeof user === 'string') return user.trim()

  const fullName = [user.name, user.surname].filter(Boolean).join(' ').trim()
  return fullName || user.email || ''
}

export const getUserRole = (role) => USER_ROLES[role] || UNKNOWN_ROLE

export const normalizeUser = (user) => {
  if (!user || typeof user !== 'object') return null

  return {
    ...user,
    createdAt: user.createdAt ?? user.created_at ?? null,
    updatedAt: user.updatedAt ?? user.updated_at ?? null,
    confirmedAt: user.confirmedAt ?? user.confirmed_at ?? null,
    deletedAt: user.deletedAt ?? user.deleted_at ?? null
  }
}

export const getUserStatus = (user) =>
  (user?.confirmedAt ?? user?.confirmed_at)
    ? { label: 'Active', badgeClass: 'bg-green-lt' }
    : { label: 'Pending', badgeClass: 'bg-yellow-lt' }

export const getUserInitials = (user) => {
  if (!user) return '?'
  const parts = [user.name, user.surname]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  if (typeof user.email === 'string' && user.email.trim()) {
    return user.email.trim()[0].toUpperCase()
  }
  return '?'
}
