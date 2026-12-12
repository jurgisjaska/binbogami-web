export const MAX_RECEIPT_FILE_SIZE = 20 * 1024 * 1024 // 20 MiB

export const ALLOWED_RECEIPT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'application/pdf'
]

export const ALLOWED_RECEIPT_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.pdf']

export const RECEIPT_FILE_ACCEPT = [
  ...ALLOWED_RECEIPT_EXTENSIONS,
  ...ALLOWED_RECEIPT_MIME_TYPES
].join(',')

export const RECEIPT_PROCESSORS = [
  {
    value: 'ocr',
    label: 'OCR (Tesseract)',
    shortLabel: 'OCR',
    description: 'Fast local optical character recognition for standard printed receipts.',
    icon: 'ti ti-scan',
    badgeClass: 'bg-azure-lt'
  },
  {
    value: 'ai',
    label: 'AI (Gemini)',
    shortLabel: 'AI',
    description: 'AI-powered extraction for complex layouts, faded prints, or PDFs.',
    icon: 'ti ti-sparkles',
    badgeClass: 'bg-purple-lt'
  }
]

const PROCESSOR_MAP = Object.fromEntries(
  RECEIPT_PROCESSORS.map((processor) => [processor.value, processor])
)

const UNKNOWN_PROCESSOR = {
  value: '',
  label: 'Unknown',
  shortLabel: 'Unknown',
  description: '',
  icon: 'ti ti-help',
  badgeClass: 'bg-secondary-lt'
}

export const RECEIPT_STATUS_PENDING = 0
export const RECEIPT_STATUS_PROCESSING = 1
export const RECEIPT_STATUS_DONE = 2
export const RECEIPT_STATUS_FAILED = 3

export const RECEIPT_STATUSES = {
  [RECEIPT_STATUS_PENDING]: {
    value: RECEIPT_STATUS_PENDING,
    label: 'Pending',
    badgeClass: 'bg-yellow-lt',
    icon: 'ti ti-clock'
  },
  [RECEIPT_STATUS_PROCESSING]: {
    value: RECEIPT_STATUS_PROCESSING,
    label: 'Processing',
    badgeClass: 'bg-blue-lt',
    icon: 'ti ti-loader-2'
  },
  [RECEIPT_STATUS_DONE]: {
    value: RECEIPT_STATUS_DONE,
    label: 'Done',
    badgeClass: 'bg-green-lt',
    icon: 'ti ti-check'
  },
  [RECEIPT_STATUS_FAILED]: {
    value: RECEIPT_STATUS_FAILED,
    label: 'Failed',
    badgeClass: 'bg-red-lt',
    icon: 'ti ti-alert-triangle'
  }
}

const UNKNOWN_STATUS = {
  value: -1,
  label: 'Unknown',
  badgeClass: 'bg-secondary-lt',
  icon: 'ti ti-help'
}

const MIME_LABELS = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
  'image/bmp': 'BMP',
  'application/pdf': 'PDF'
}

export const getReceiptStatus = (status) => RECEIPT_STATUSES[status] || UNKNOWN_STATUS

export const getReceiptProcessor = (processor) => {
  if (!processor) return UNKNOWN_PROCESSOR
  return PROCESSOR_MAP[String(processor).toLowerCase()] || {
    ...UNKNOWN_PROCESSOR,
    label: String(processor).toUpperCase(),
    shortLabel: String(processor).toUpperCase()
  }
}

export const isReceiptImageMime = (mimeType) =>
  typeof mimeType === 'string' && mimeType.toLowerCase().startsWith('image/')

export const isReceiptPdfMime = (mimeType) =>
  typeof mimeType === 'string' && mimeType.toLowerCase() === 'application/pdf'

export const getReceiptFileVisual = (mimeType) => {
  if (isReceiptPdfMime(mimeType)) {
    return {
      icon: 'ti ti-file-type-pdf',
      avatarClass: 'bg-red-lt text-red'
    }
  }
  if (isReceiptImageMime(mimeType)) {
    return {
      icon: 'ti ti-photo',
      avatarClass: 'bg-primary-lt text-primary'
    }
  }
  return {
    icon: 'ti ti-file-invoice',
    avatarClass: 'bg-secondary-lt text-secondary'
  }
}

export const formatMimeType = (mimeType) => {
  if (!mimeType) return '—'
  return MIME_LABELS[mimeType.toLowerCase()] || mimeType
}

export const formatFileSize = (bytes) => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const validateReceiptFile = (file) => {
  if (!file) {
    return 'Please select a receipt image or PDF file.'
  }

  if (file.size === 0) {
    return 'The selected file is empty.'
  }

  if (file.size > MAX_RECEIPT_FILE_SIZE) {
    return 'File exceeds the 20 MB maximum upload size.'
  }

  const mime = (file.type || '').toLowerCase()
  if (mime) {
    if (!ALLOWED_RECEIPT_MIME_TYPES.includes(mime)) {
      return 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, BMP, or PDF.'
    }
    return null
  }

  const lowerName = (file.name || '').toLowerCase()
  const hasAllowedExtension = ALLOWED_RECEIPT_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasAllowedExtension) {
    return 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, BMP, or PDF.'
  }

  return null
}
