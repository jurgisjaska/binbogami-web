export const USER_ROLE_DEFAULT = 1
export const USER_ROLE_READONLY = 2
export const USER_ROLE_BILLING = 3
export const USER_ROLE_ADMIN = 4
export const USER_ROLE_MANAGER = 5
export const USER_ROLE_OWNER = 6

export const EMAIL_MAX_LENGTH = 127
export const PROFILE_FIELD_MIN_LENGTH = 3
export const PROFILE_FIELD_MAX_LENGTH = 63

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const MAX_USER_PICTURE_SIZE = 5 * 1024 * 1024 // 5 MiB

export const ALLOWED_USER_PICTURE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
]

export const ALLOWED_USER_PICTURE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif']

export const USER_PICTURE_ACCEPT = [
  ...ALLOWED_USER_PICTURE_EXTENSIONS,
  ...ALLOWED_USER_PICTURE_MIME_TYPES
].join(',')

export const USER_ROLES = {
  [USER_ROLE_DEFAULT]: { label: 'Member', badgeClass: 'bg-secondary-lt' },
  [USER_ROLE_READONLY]: { label: 'Read-only', badgeClass: 'bg-azure-lt' },
  [USER_ROLE_BILLING]: { label: 'Billing', badgeClass: 'bg-cyan-lt' },
  [USER_ROLE_ADMIN]: { label: 'Admin', badgeClass: 'bg-orange-lt' },
  [USER_ROLE_MANAGER]: { label: 'Manager', badgeClass: 'bg-purple-lt' },
  [USER_ROLE_OWNER]: { label: 'Owner', badgeClass: 'bg-primary-lt' }
}

export const USER_ROLE_OPTIONS = Object.entries(USER_ROLES).map(([value, info]) => ({
  value: Number(value),
  ...info
}))

const UNKNOWN_ROLE = { label: 'Unknown', badgeClass: 'bg-secondary-lt' }

export const isUserAdmin = (user) => {
  const role = Number(user?.role)
  return Boolean(USER_ROLES[role]) && role >= USER_ROLE_ADMIN
}

export const canManageUserRole = (actorRole, targetRole = USER_ROLE_DEFAULT) => {
  const actor = Number(actorRole)
  const target = Number(targetRole ?? USER_ROLE_DEFAULT)

  if (!USER_ROLES[actor] || actor < USER_ROLE_ADMIN) return false
  if (!USER_ROLES[target]) return false
  if (actor === USER_ROLE_OWNER) return true
  return target < actor
}

export const canDeleteUser = (actor, targetUser) => {
  if (!actor || !targetUser?.id) return false
  if (actor.id && actor.id === targetUser.id) return false
  if (targetUser.deletedAt ?? targetUser.deleted_at) return false
  return canManageUserRole(actor.role, targetUser.role)
}

export const getAssignableUserRoles = (actorRole) =>
  USER_ROLE_OPTIONS.filter((option) => canManageUserRole(actorRole, option.value))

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
    picture: user.picture ?? null,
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

export const validateEmailField = (rawValue) => {
  const value = typeof rawValue === 'string' ? rawValue.trim() : ''
  if (!value) return 'Email is required.'
  if (value.length > EMAIL_MAX_LENGTH) {
    return `Email must be ${EMAIL_MAX_LENGTH} characters or fewer.`
  }
  if (!EMAIL_PATTERN.test(value)) {
    return 'Enter an email address in the format you@example.com.'
  }
  return null
}

export const validateProfileField = (field, rawValue) => {
  const value = typeof rawValue === 'string' ? rawValue.trim() : ''

  if (field === 'name') {
    if (!value) return 'Name is required.'
    if (value.length < PROFILE_FIELD_MIN_LENGTH) {
      return `Name must be at least ${PROFILE_FIELD_MIN_LENGTH} characters.`
    }
    if (value.length > PROFILE_FIELD_MAX_LENGTH) {
      return `Name must be ${PROFILE_FIELD_MAX_LENGTH} characters or fewer.`
    }
    return null
  }

  if (field === 'surname') {
    if (!value) return 'Surname is required.'
    if (value.length < PROFILE_FIELD_MIN_LENGTH) {
      return `Surname must be at least ${PROFILE_FIELD_MIN_LENGTH} characters.`
    }
    if (value.length > PROFILE_FIELD_MAX_LENGTH) {
      return `Surname must be ${PROFILE_FIELD_MAX_LENGTH} characters or fewer.`
    }
    return null
  }

  if (field === 'position') {
    if (!value) return null
    if (value.length < PROFILE_FIELD_MIN_LENGTH) {
      return `Position must be at least ${PROFILE_FIELD_MIN_LENGTH} characters, or leave blank.`
    }
    if (value.length > PROFILE_FIELD_MAX_LENGTH) {
      return `Position must be ${PROFILE_FIELD_MAX_LENGTH} characters or fewer.`
    }
    return null
  }

  return null
}

export const validateUserPictureFile = (file) => {
  if (!file) {
    return 'Please choose an image file.'
  }

  if (file.size === 0) {
    return 'The selected image is empty.'
  }

  if (file.size > MAX_USER_PICTURE_SIZE) {
    return 'Profile picture exceeds the 5 MB maximum upload size.'
  }

  const mime = (file.type || '').toLowerCase()
  if (mime) {
    if (!ALLOWED_USER_PICTURE_MIME_TYPES.includes(mime)) {
      return 'Unsupported image format. Allowed formats: JPEG, PNG, WebP, or GIF.'
    }
    return null
  }

  const lowerName = (file.name || '').toLowerCase()
  const hasAllowedExtension = ALLOWED_USER_PICTURE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasAllowedExtension) {
    return 'Unsupported image format. Allowed formats: JPEG, PNG, WebP, or GIF.'
  }

  return null
}
