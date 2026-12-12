import { canManageUserRole, USER_ROLE_DEFAULT } from '@/utils/user.js'

export const INVITATION_STATUS_FILTERS = [
  { value: 'any', label: 'All', icon: 'ti ti-mail' },
  { value: 'pending', label: 'Pending', icon: 'ti ti-clock' },
  { value: 'accepted', label: 'Accepted', icon: 'ti ti-circle-check' },
  { value: 'expired', label: 'Expired', icon: 'ti ti-calendar-off' },
  { value: 'revoked', label: 'Revoked', icon: 'ti ti-ban' }
]

export const INVITATION_STATUSES = {
  pending: { value: 'pending', label: 'Pending', badgeClass: 'bg-yellow-lt' },
  accepted: { value: 'accepted', label: 'Accepted', badgeClass: 'bg-green-lt' },
  expired: { value: 'expired', label: 'Expired', badgeClass: 'bg-secondary-lt' },
  revoked: { value: 'revoked', label: 'Revoked', badgeClass: 'bg-red-lt' }
}

export const normalizeInvitation = (invitation) => {
  if (!invitation || typeof invitation !== 'object') return null

  return {
    ...invitation,
    role: invitation.role ?? null,
    createdBy: invitation.createdBy ?? invitation.created_by ?? null,
    userId: invitation.userId ?? invitation.user_id ?? null,
    createdAt: invitation.createdAt ?? invitation.created_at ?? null,
    openedAt: invitation.openedAt ?? invitation.opened_at ?? null,
    deletedAt: invitation.deletedAt ?? invitation.deleted_at ?? null,
    expiredAt: invitation.expiredAt ?? invitation.expired_at ?? null
  }
}

export const getInvitationStatus = (invitation, now = new Date()) => {
  const normalized = normalizeInvitation(invitation)
  if (!normalized) return INVITATION_STATUSES.expired

  if (normalized.userId) {
    return INVITATION_STATUSES.accepted
  }

  if (normalized.deletedAt) {
    return INVITATION_STATUSES.revoked
  }

  if (normalized.expiredAt) {
    const expiresTime = new Date(normalized.expiredAt).getTime()
    if (!Number.isNaN(expiresTime) && expiresTime <= now.getTime()) {
      return INVITATION_STATUSES.expired
    }
  }

  return INVITATION_STATUSES.pending
}

export const isInvitationPending = (invitation, now = new Date()) =>
  getInvitationStatus(invitation, now).value === 'pending'

export const canRevokeInvitation = (invitation, actorRole, now = new Date()) => {
  if (!invitation?.id) return false
  if (!isInvitationPending(invitation, now)) return false
  return canManageUserRole(actorRole, invitation.role ?? USER_ROLE_DEFAULT)
}
