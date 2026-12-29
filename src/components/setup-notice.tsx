export function SetupNotice({ moduleName }: { moduleName: string }) {
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
      <p className="font-bold">Database setup baaki hai ({moduleName})</p>
      <p className="mt-1">
        Is module ko activate karne ke liye Supabase Dashboard → SQL Editor mein{' '}
        <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
          supabase/petpooja_modules.sql
        </code>{' '}
        run karein. Run karne ke baad ye page refresh karein.
      </p>
    </div>
  )
}
