// AMFI's scheme_type is verbose (e.g. "Open Ended Schemes"); trim the
// trailing "Scheme(s)" for compact display in tables/tags.
export function shortSchemeType(schemeType: string | undefined | null): string {
  return schemeType ? schemeType.replace(/\s*Schemes?\s*$/i, '') : '—';
}
