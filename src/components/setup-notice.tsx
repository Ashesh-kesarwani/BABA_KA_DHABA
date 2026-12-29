export function SetupNotice({ moduleName }: { moduleName: string }) {
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
      <p className="font-bold">Database setup required ({moduleName})</p>
      <p className="mt-1">
        To enable this module, run{' '}
        <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
          supabase/petpooja_modules.sql
        </code>{' '}
        in Supabase Dashboard → SQL Editor, then refresh this page.
      </p>
    </div>
  )
}
