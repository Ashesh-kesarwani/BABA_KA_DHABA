export function PosLoading() {
  return (
    <div aria-busy="true" aria-label="Loading page" className="animate-pulse space-y-6">
      <div className="space-y-3">
        <div className="h-3 w-28 rounded-full bg-ink/10" />
        <div className="h-10 w-64 max-w-full rounded-2xl bg-ink/10" />
        <div className="h-4 w-96 max-w-full rounded-full bg-ink/5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-28 rounded-[1.75rem] border border-ink/8 bg-white/70" />
        <div className="h-28 rounded-[1.75rem] border border-ink/8 bg-white/70" />
        <div className="h-28 rounded-[1.75rem] border border-ink/8 bg-white/70" />
        <div className="h-28 rounded-[1.75rem] border border-ink/8 bg-white/70" />
      </div>

      <div className="h-64 rounded-[1.75rem] border border-ink/8 bg-white/70" />
    </div>
  )
}
