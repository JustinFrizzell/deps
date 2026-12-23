import type { Dependency } from './types'

/** Identifies a Dependency. Unambiguous for any names, including ones that contain `->`. */
export const dependencyKey = ({ upstream, downstream }: Dependency) =>
  JSON.stringify([upstream, downstream])
