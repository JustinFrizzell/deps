export interface NameParts {
  displayName: string
  namespace: string
}

export const DEFAULT_FILE_EXTENSIONS: readonly string[] = [
  '.xlsx',
  '.xlsm',
  '.xls',
  '.csv',
  '.tsv',
  '.txt',
  '.json',
  '.xml',
  '.yaml',
  '.yml',
  '.parquet',
  '.avro',
  '.orc',
  '.sql',
  '.pbix',
  '.ipynb',
  '.py',
]

/**
 * Splits a name on its last `.` into Namespace and Display name. A known file extension
 * (the final suffix only, any case) does not count as that `.` and stays in the Display name.
 */
export function displayName(name: string, extensions: readonly string[]): NameParts {
  let end = name.length
  const lastDot = name.lastIndexOf('.')
  if (lastDot !== -1) {
    const suffix = name.slice(lastDot).toLowerCase()
    if (extensions.some((extension) => extension.toLowerCase() === suffix)) end = lastDot
  }
  const dot = name.lastIndexOf('.', end - 1)
  if (dot === -1 || end === 0) return { displayName: name, namespace: '' }
  return { displayName: name.slice(dot + 1), namespace: name.slice(0, dot) }
}
