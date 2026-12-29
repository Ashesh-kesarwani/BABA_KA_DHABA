export function ProfileMissing() {
  return (
    <section className="rounded-[2rem] border border-ember/20 bg-white p-8 shadow-sm sm:p-12">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-ember">Profile missing</p>
      <h1 className="mt-3 font-serif text-3xl font-semibold">Profile not found.</h1>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink/65">
        Run the required SQL migration in Supabase, then sign out and sign in again. If the issue persists, contact your Admin.
      </p>
    </section>
  )
}
