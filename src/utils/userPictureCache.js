import { ref } from 'vue'

export const userPictureVersion = ref(0)

const urlCache = new Map()
const inflightRequests = new Map()

const getPictureEndpoint = (userId, isCurrentUser) =>
  isCurrentUser ? '/v1/users/me/picture' : `/v1/users/${userId}/picture`

export const loadUserPictureUrl = async (userApi, { userId, pictureKey, isCurrentUser = false }) => {
  if (!userApi || !pictureKey) return null
  if (!isCurrentUser && !userId) return null

  const endpoint = getPictureEndpoint(userId, isCurrentUser)
  const cacheKey = `${endpoint}|${pictureKey}|${userPictureVersion.value}`

  if (urlCache.has(cacheKey)) {
    return urlCache.get(cacheKey)
  }

  if (inflightRequests.has(cacheKey)) {
    return inflightRequests.get(cacheKey)
  }

  const requestPromise = userApi
    .get(endpoint, { responseType: 'blob' })
    .then((response) => {
      const rawBlob = response.data
      if (!rawBlob) return null

      const headerContentType = (response.headers?.['content-type'] || '').split(';')[0].trim()
      const blobType =
        rawBlob?.type && rawBlob.type !== 'application/octet-stream'
          ? rawBlob.type
          : headerContentType && headerContentType !== 'application/octet-stream'
            ? headerContentType
            : 'image/png'

      const typedBlob =
        rawBlob instanceof Blob && rawBlob.type === blobType
          ? rawBlob
          : new Blob([rawBlob], { type: blobType })

      const objectUrl = URL.createObjectURL(typedBlob)
      urlCache.set(cacheKey, objectUrl)
      return objectUrl
    })
    .catch(() => null)
    .finally(() => {
      inflightRequests.delete(cacheKey)
    })

  inflightRequests.set(cacheKey, requestPromise)
  return requestPromise
}

export const invalidateUserPicture = (userId = null) => {
  const prefixes = ['/v1/users/me/picture|']
  if (userId) {
    prefixes.push(`/v1/users/${userId}/picture|`)
  }

  for (const [key, url] of urlCache.entries()) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) {
      URL.revokeObjectURL(url)
      urlCache.delete(key)
    }
  }

  for (const key of inflightRequests.keys()) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) {
      inflightRequests.delete(key)
    }
  }

  userPictureVersion.value += 1
}

export const clearUserPictureCache = () => {
  for (const url of urlCache.values()) {
    URL.revokeObjectURL(url)
  }
  urlCache.clear()
  inflightRequests.clear()
  userPictureVersion.value += 1
}
