import type { AuthorityRecord } from '../types/rti';
import { AUTHORITIES } from './registry.generated';

/**
 * Central & State Public Authority registry, linked to the topic rules.
 * The data lives in backend/app/services/registry.py and is generated into
 * registry.generated.ts (run `python -m scripts.export_registry` in backend/).
 *
 * Keywords are matched on whole words (with simple plurals), so short terms
 * such as "pf" or "nit" do not fire inside longer words.
 * Place names belong in intentAnalyzer's state detection, not here.
 */
export { AUTHORITIES, UNIDENTIFIED_AUTHORITY_ID } from './registry.generated';

export function getAuthorityById(id?: string): AuthorityRecord | undefined {
  if (!id) return undefined;
  return AUTHORITIES.find((auth) => auth.id === id);
}
