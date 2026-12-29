export function isMissingSchemaError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    /does not exist|could not find the table|could not find the function/i.test(
      error.message ?? '',
    )
  )
}
