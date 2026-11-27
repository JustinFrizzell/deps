export interface NameParts {
  displayName: string
  namespace: string
}

// Simple last-dot split; known file extensions are handled by a later ticket.
export function displayName(name: string): NameParts {
  const dot = name.lastIndexOf('.')
  if (dot === -1) return { displayName: name, namespace: '' }
  return { displayName: name.slice(dot + 1), namespace: name.slice(0, dot) }
}
