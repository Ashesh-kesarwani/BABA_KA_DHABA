'use client'

import { VelocityTilt } from '@/components/ui/motion-kit'

export function PosPreview() {
  return (
    <VelocityTilt maxTilt={8} className="mx-auto w-full max-w-lg lg:mx-0 lg:ml-auto">
    <div
      className="relative w-full"
      aria-label="Illustration of BABA KA DHABA tables, KOT ticket, and GST bill"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-ember/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 h-60 w-60 rounded-full bg-moss/20 blur-3xl" />

      <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-moss p-5 text-cream shadow-[0_28px_80px_-36px_rgba(29,26,22,0.55)] sm:p-6">
        <div className="flex items-center justify-between border-b border-cream/12 pb-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cream/60">
              Service Floor
            </p>
            <p className="mt-0.5 font-serif text-xl font-semibold">Live Tables</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cream/20 bg-cream/10 px-3 py-1 text-[11px] font-semibold text-cream/90">
            <span className="h-2 w-2 rounded-full bg-ember" />
            Dinner Shift
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-cream/12 bg-cream/8 p-3">
            <p className="font-mono text-[10px] text-cream/60">T-01</p>
            <p className="mt-1 text-xs font-semibold text-cream">Free</p>
            <p className="mt-2 text-[10px] text-cream/55">4 seats</p>
          </div>
          <div className="rounded-2xl border border-ember/60 bg-ember/20 p-3">
            <p className="font-mono text-[10px] text-cream/85">T-04</p>
            <p className="mt-1 text-xs font-semibold text-white">Serving</p>
            <p className="mt-2 font-mono text-[10px] text-cream/90">₹651</p>
          </div>
          <div className="rounded-2xl border border-cream/12 bg-cream/8 p-3">
            <p className="font-mono text-[10px] text-cream/60">T-07</p>
            <p className="mt-1 text-xs font-semibold text-cream">Billing</p>
            <p className="mt-2 font-mono text-[10px] text-cream/80">₹1,180</p>
          </div>
          <div className="rounded-2xl border border-cream/12 bg-cream/8 p-3">
            <p className="font-mono text-[10px] text-cream/60">T-02</p>
            <p className="mt-1 text-xs font-semibold text-cream">Serving</p>
            <p className="mt-2 font-mono text-[10px] text-cream/80">₹420</p>
          </div>
          <div className="rounded-2xl border border-cream/12 bg-cream/8 p-3">
            <p className="font-mono text-[10px] text-cream/60">T-05</p>
            <p className="mt-1 text-xs font-semibold text-cream">Free</p>
            <p className="mt-2 text-[10px] text-cream/55">2 seats</p>
          </div>
          <div className="rounded-2xl border border-cream/12 bg-cream/8 p-3">
            <p className="font-mono text-[10px] text-cream/60">T-08</p>
            <p className="mt-1 text-xs font-semibold text-cream">KOT Sent</p>
            <p className="mt-2 font-mono text-[10px] text-cream/80">₹890</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-cream/12 bg-cream/8 px-4 py-3 text-xs">
          <span className="text-cream/70">Today&apos;s Sales</span>
          <span className="font-mono font-bold text-white">₹28,450 · UPI 54%</span>
        </div>
      </div>

      <div className="relative -mt-6 grid grid-cols-1 gap-3 px-2 sm:grid-cols-2 sm:px-4">
        <div className="rotate-[-2deg] rounded-2xl border border-ink/10 bg-cream p-4 font-mono text-[11px] text-ink shadow-xl shadow-ink/15">
          <p className="flex items-center justify-between border-b border-dashed border-ink/20 pb-2 font-bold">
            <span>KOT #048</span>
            <span className="rounded bg-ember px-1.5 py-0.5 text-[10px] text-white">T-04</span>
          </p>
          <p className="mt-2.5 flex justify-between">
            <span>2 × Masala Chai</span>
            <span className="text-ink/55">Ready</span>
          </p>
          <p className="mt-1.5 flex justify-between">
            <span>1 × Paneer Tikka</span>
            <span className="text-ember">Prep</span>
          </p>
          <p className="mt-1.5 flex justify-between">
            <span>2 × Butter Naan</span>
            <span className="text-ember">Prep</span>
          </p>
        </div>

        <div className="rotate-[1.5deg] rounded-2xl border border-ink/10 bg-white p-4 font-mono text-[11px] text-ink shadow-xl shadow-ink/15">
          <p className="flex items-center justify-between border-b border-dashed border-ink/20 pb-2 font-bold">
            <span>TAX BILL</span>
            <span>#1042</span>
          </p>
          <p className="mt-2.5 flex justify-between text-ink/70">
            <span>Subtotal</span>
            <span>₹620.00</span>
          </p>
          <p className="mt-1 flex justify-between text-ink/70">
            <span>CGST + SGST (5%)</span>
            <span>₹31.00</span>
          </p>
          <p className="mt-2.5 flex justify-between border-t border-dashed border-ink/20 pt-2 font-bold text-ink">
            <span>TOTAL · UPI</span>
            <span>₹651.00</span>
          </p>
        </div>
      </div>
    </div>
    </VelocityTilt>
  )
}
