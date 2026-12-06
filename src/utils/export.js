const escapeCsvValue = (value) => {
  if (value === null || value === undefined) {
    return ''
  }
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const resolveCellValue = (row, col) =>
  typeof col.format === 'function' ? col.format(row[col.key], row) : row[col.key]

export const toCsv = (rows, columns) => {
  const header = columns.map((col) => escapeCsvValue(col.label)).join(',')
  const body = rows.map((row) =>
    columns.map((col) => escapeCsvValue(resolveCellValue(row, col))).join(',')
  )
  return '\uFEFF' + [header, ...body].join('\r\n')
}

export const toJson = (rows, columns) => {
  const projected = rows.map((row) => {
    const obj = {}
    for (const col of columns) {
      obj[col.key] = resolveCellValue(row, col) ?? null
    }
    return obj
  })
  return JSON.stringify(projected, null, 2)
}

export const triggerFileDownload = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const exportRows = (rows, columns, format, baseFilename = 'export') => {
  const dateStamp = new Date().toISOString().slice(0, 10)
  if (format === 'csv') {
    triggerFileDownload(
      toCsv(rows, columns),
      `${baseFilename}-${dateStamp}.csv`,
      'text/csv;charset=utf-8;'
    )
    return true
  }
  if (format === 'json') {
    triggerFileDownload(
      toJson(rows, columns),
      `${baseFilename}-${dateStamp}.json`,
      'application/json;charset=utf-8;'
    )
    return true
  }
  return false
}
