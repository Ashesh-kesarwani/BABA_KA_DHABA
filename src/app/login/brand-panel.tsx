import { Brand } from '@/components/brand'

export function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-moss p-10 text-cream lg:flex lg:flex-col lg:justify-between">
      <div className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-ember/25 blur-3xl" />
      <div className="relative">
        <Brand tone="dark" />
      </div>
      <div className="relative mt-16">
        <span className="inline-flex rounded-full border border-cream/15 bg-cream/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-cream/80">
          Restaurant POS
        </span>
        <h2 className="mt-5 max-w-sm font-serif text-4xl font-semibold leading-tight xl:text-5xl">
          From counter to kitchen, one calm flow.
        </h2>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/65">
          Simple sign-in for your team, with secure role-based access for Admins and Cashiers.
        </p>
      </div>
      <div className="relative mt-12 w-56 rotate-[-3deg] rounded-2xl bg-cream p-4 font-mono text-[11px] text-ink shadow-2xl shadow-black/25">
        <p className="flex justify-between border-b border-dashed border-ink/20 pb-2 font-bold">
          <span>TABLE 04</span>
          <span>#1024</span>
        </p>
        <p className="mt-3 flex justify-between"><span>2 × Masala Chai</span><span>₹120</span></p>
        <p className="mt-1.5 flex justify-between"><span>1 × Paneer Tikka</span><span>₹320</span></p>
        <p className="mt-3 flex justify-between border-t border-dashed border-ink/20 pt-2 font-bold">
          <span>TOTAL</span>
          <span>₹440</span>
        </p>
      </div>
    </div>
  )
}
