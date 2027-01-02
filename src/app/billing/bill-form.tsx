'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { ManagerOverrideModal } from '@/components/manager-override-modal'
import { createBill } from './actions'
import { cardClass, inputClass, labelClass } from '@/app/menu/styles'

type BillItem = {
  item_name: string
  unit_price: number | string
  quantity: number
  gst_rate?: number
}

type CustomerRef = {
  phone: string
  name: string
  loyalty_points: number
}

type BillFormProps = {
  orderId: string
  tableName: string
  orderType?: string
  initialPhone?: string
  initialName?: string
  customers?: CustomerRef[]
  items: BillItem[]
  gstRate: number
  isPriv: boolean
  cashierMaxDiscountPct: number
  hasManagerPin: boolean
  notice: string | null
  error: string | null
}

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatPrice(value: number) {
  return priceFormatter.format(Number.isFinite(value) ? value : 0)
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function formatPercent(value: number) {
  return String(Number(value.toFixed(2)))
}

const successClass =
  'mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900'
const errorClass =
  'mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'
const summaryRowClass = 'flex items-center justify-between gap-4 text-sm'

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex w-full items-center justify-center rounded-lg bg-[#c52031] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a51b29] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#c52031]/25 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? 'Saving bill...' : 'Save & settle bill'}
    </button>
  )
}

export function BillForm({
  orderId,
  tableName,
  orderType = 'dine_in',
  initialPhone = '',
  initialName = '',
  customers = [],
  items,
  gstRate,
  isPriv,
  cashierMaxDiscountPct,
  hasManagerPin,
  notice,
  error,
}: BillFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount')
  const [discountValue, setDiscountValue] = useState('0')
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'card'>('cash')
  const [packagingCharge, setPackagingCharge] = useState('0')
  const [deliveryCharge, setDeliveryCharge] = useState('0')
  const [serviceCharge, setServiceCharge] = useState('0')
  const [autoRoundOff, setAutoRoundOff] = useState(true)
  const [isComplimentary, setIsComplimentary] = useState(false)
  const [customerPhone, setCustomerPhone] = useState(initialPhone)
  const [customerName, setCustomerName] = useState(initialName)
  const [redeemPoints, setRedeemPoints] = useState('0')
  const [overridePin, setOverridePin] = useState('')
  const [discountReason, setDiscountReason] = useState('')
  const [overrideOpen, setOverrideOpen] = useState(false)

  const customerByPhone = useMemo(() => {
    const map = new Map<string, CustomerRef>()
    for (const c of customers) map.set(c.phone.replace(/[^0-9+]/g, ''), c)
    return map
  }, [customers])

  const cleanPhone = customerPhone.replace(/[^0-9+]/g, '')
  const matchedCustomer = cleanPhone.length >= 7 ? customerByPhone.get(cleanPhone) : undefined

  const subtotal = round2(
    items.reduce((sum, item) => sum + round2(Number(item.unit_price) * item.quantity), 0),
  )

  const rawDiscount = discountValue.trim()
  const numericDiscount = Number(rawDiscount)
  const discountValid =
    rawDiscount !== '' &&
    Number.isFinite(numericDiscount) &&
    numericDiscount >= 0 &&
    (discountType === 'percent' ? numericDiscount <= 100 : numericDiscount <= subtotal)

  const discountAmount = discountValid
    ? discountType === 'percent'
      ? round2((subtotal * numericDiscount) / 100)
      : round2(numericDiscount)
    : 0
  const effectiveDiscountPct = subtotal > 0 ? round2((discountAmount * 100) / subtotal) : 0
  const needsOverride = !isPriv && discountAmount > 0 && effectiveDiscountPct > cashierMaxDiscountPct
  const taxable = round2(subtotal - discountAmount)
  const ratio = subtotal > 0 ? taxable / subtotal : 0
  let cgst = 0
  let sgst = 0
  for (const item of items) {
    const rate = typeof item.gst_rate === 'number' ? item.gst_rate : gstRate
    const lineTaxable = round2(Number(item.unit_price) * item.quantity * ratio)
    const lineCgst = round2((lineTaxable * rate) / 200)
    cgst = round2(cgst + lineCgst)
    sgst = round2(sgst + lineCgst)
  }
  const effectiveGst = taxable > 0 ? round2(((cgst + sgst) * 100) / taxable) : gstRate
  const pkg = Math.max(0, Number(packagingCharge) || 0)
  const del = Math.max(0, Number(deliveryCharge) || 0)
  const svc = Math.max(0, Number(serviceCharge) || 0)
  const rawTotal = round2(taxable + cgst + sgst + pkg + del + svc)
  const roundedTotal = autoRoundOff ? Math.round(rawTotal) : rawTotal
  const roundOffAmt = isComplimentary ? 0 : round2(roundedTotal - rawTotal)
  const availPoints = matchedCustomer?.loyalty_points ?? 0
  const requestedRedeem = Math.max(0, Math.floor(Number(redeemPoints) || 0))
  const appliedRedeem = isComplimentary ? 0 : Math.min(requestedRedeem, availPoints, Math.floor(roundedTotal))
  const finalTotal = isComplimentary ? 0 : round2(Math.max(0, roundedTotal - appliedRedeem))
  const earnedPoints = isComplimentary || cleanPhone.length < 7 ? 0 : Math.floor(finalTotal / 100)

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c52031]">Billing</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Create bill
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#64748b]">
            Bill for open order on <span className="font-bold text-ink">{tableName}</span>. Final totals &amp; loyalty points are calculated on the server.
          </p>
        </div>
        <Link
          href={`/billing/${orderId}/split`}
          className="rounded-lg border border-[#d3dce6] bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-[#c52031] hover:text-[#c52031]"
        >
          Split bill (itemized) →
        </Link>
      </header>

      {notice && <p role="status" className={successClass}>{notice}</p>}
      {error && <p role="alert" className={errorClass}>{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <section className={cardClass}>
          <h2 className="font-serif text-xl font-semibold text-ink">Order items ({items.length})</h2>
          <ul className="mt-4 divide-y divide-dashed divide-[#e5e7eb]">
            {items.map((item, index) => (
              <li key={`${item.item_name}-${index}`} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{item.item_name}</p>
                  <p className="mt-0.5 text-xs text-[#64748b]">
                    {item.quantity} × {formatPrice(Number(item.unit_price))}
                  </p>
                </div>
                <p className="font-mono text-sm font-bold text-ink">
                  {formatPrice(round2(Number(item.unit_price) * item.quantity))}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${cardClass} lg:sticky lg:top-20`}>
          <h2 className="font-serif text-xl font-semibold text-ink">Bill details</h2>

          <form
            ref={formRef}
            action={createBill}
            onSubmit={(event) => {
              if (needsOverride && (!overridePin || !discountReason)) {
                event.preventDefault()
                setOverrideOpen(true)
              }
            }}
            className="mt-4 space-y-4"
          >
            <input type="hidden" name="order_id" value={orderId} />
            <input type="hidden" name="override_pin" value={overridePin} />
            <input type="hidden" name="discount_reason" value={discountReason} />

            {/* Customer & Loyalty */}
            <div className="space-y-3 rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4b5964]">
                Customer &amp; Loyalty (auto-earn 1 pt / ₹100)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  name="customer_phone"
                  type="tel"
                  maxLength={20}
                  value={customerPhone}
                  onChange={(e) => {
                    const next = e.target.value
                    setCustomerPhone(next)
                    const hit = customerByPhone.get(next.replace(/[^0-9+]/g, ''))
                    if (hit && !customerName) setCustomerName(hit.name)
                  }}
                  placeholder="Customer phone"
                  className={inputClass}
                />
                <input
                  name="customer_name"
                  type="text"
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Guest name (optional)"
                  className={inputClass}
                />
              </div>
              {matchedCustomer && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fdf5f6] px-3 py-2 text-xs text-[#c52031]">
                  <span className="font-semibold">
                    {matchedCustomer.name} · {availPoints} pts available
                  </span>
                  {availPoints > 0 && (
                    <label className="flex items-center gap-1.5 font-semibold">
                      <span>Redeem:</span>
                      <input
                        name="redeem_points"
                        type="number"
                        min="0"
                        max={availPoints}
                        step="1"
                        value={redeemPoints}
                        onChange={(e) => setRedeemPoints(e.target.value)}
                        className="w-16 rounded-md border border-[#f8c6cd] bg-white px-2 py-0.5 text-xs text-[#09151f]"
                      />
                    </label>
                  )}
                </div>
              )}
              {!matchedCustomer && <input type="hidden" name="redeem_points" value="0" />}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className={labelClass}>Discount type</span>
                <select
                  name="discount_type"
                  value={discountType}
                  onChange={(event) => setDiscountType(event.target.value as 'amount' | 'percent')}
                  className={inputClass}
                >
                  <option value="amount">Amount (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className={labelClass}>
                  Discount {discountType === 'percent' ? '(%)' : '(₹)'}
                </span>
                <input
                  name="discount_value"
                  type="number"
                  required
                  min="0"
                  max={discountType === 'percent' ? '100' : undefined}
                  step="0.01"
                  value={discountValue}
                  onChange={(event) => setDiscountValue(event.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            {!discountValid && (
              <p className="text-xs font-medium text-red-700">
                {discountType === 'percent'
                  ? 'Percent must be between 0 and 100.'
                  : `Amount must be between 0 and ${formatPrice(subtotal)}.`}
              </p>
            )}

            {/* Extra Charges */}
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  Packaging ₹
                </span>
                <input
                  name="packaging_charge"
                  type="number"
                  min="0"
                  step="0.01"
                  value={packagingCharge}
                  onChange={(e) => setPackagingCharge(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  {orderType === 'delivery' ? 'Delivery ₹*' : 'Delivery ₹'}
                </span>
                <input
                  name="delivery_charge"
                  type="number"
                  min="0"
                  step="0.01"
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  Service ₹
                </span>
                <input
                  name="service_charge"
                  type="number"
                  min="0"
                  step="0.01"
                  value={serviceCharge}
                  onChange={(e) => setServiceCharge(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
              <label className="block space-y-1.5">
                <span className={labelClass}>Payment mode</span>
                <select
                  name="payment_mode"
                  value={paymentMode}
                  onChange={(event) => setPaymentMode(event.target.value as 'cash' | 'upi' | 'card')}
                  className={inputClass}
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </label>

              <div className="space-y-1.5 pb-1 text-xs font-medium text-[#4b5964]">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    name="auto_round_off"
                    type="checkbox"
                    checked={autoRoundOff}
                    onChange={(e) => setAutoRoundOff(e.target.checked)}
                    className="h-4 w-4 accent-[#c52031]"
                  />
                  <span>Auto round-off to ₹1</span>
                </label>
                {isPriv && (
                  <label className="flex cursor-pointer items-center gap-2 text-[#c52031]">
                    <input
                      name="is_complimentary"
                      type="checkbox"
                      checked={isComplimentary}
                      onChange={(e) => setIsComplimentary(e.target.checked)}
                      className="h-4 w-4 accent-[#c52031]"
                    />
                    <span>Complimentary (NC Bill)</span>
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-4">
              <div className={summaryRowClass}>
                <span className="text-[#64748b]">Subtotal</span>
                <span className="font-mono font-semibold">{formatPrice(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">
                    Discount{discountType === 'percent' && discountValid ? ` (${numericDiscount}%)` : ''}
                  </span>
                  <span className="font-mono font-semibold text-[#c52031]">− {formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className={summaryRowClass}>
                <span className="text-[#64748b]">CGST ({formatPercent(effectiveGst / 2)}%)</span>
                <span className="font-mono font-semibold">{formatPrice(cgst)}</span>
              </div>
              <div className={summaryRowClass}>
                <span className="text-[#64748b]">SGST ({formatPercent(effectiveGst / 2)}%)</span>
                <span className="font-mono font-semibold">{formatPrice(sgst)}</span>
              </div>
              {pkg > 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">Packaging</span>
                  <span className="font-mono font-semibold">{formatPrice(pkg)}</span>
                </div>
              )}
              {del > 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">Delivery</span>
                  <span className="font-mono font-semibold">{formatPrice(del)}</span>
                </div>
              )}
              {svc > 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">Service Charge</span>
                  <span className="font-mono font-semibold">{formatPrice(svc)}</span>
                </div>
              )}
              {roundOffAmt !== 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">Round-Off</span>
                  <span className="font-mono font-semibold">
                    {roundOffAmt > 0 ? `+ ${formatPrice(roundOffAmt)}` : `− ${formatPrice(Math.abs(roundOffAmt))}`}
                  </span>
                </div>
              )}
              {appliedRedeem > 0 && (
                <div className={summaryRowClass}>
                  <span className="text-[#64748b]">Loyalty Redeemed ({appliedRedeem} pts)</span>
                  <span className="font-mono font-semibold text-[#c52031]">− {formatPrice(appliedRedeem)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 border-t border-dashed border-[#cbd5e1] pt-2 text-base font-bold text-[#09151f]">
                <span>{isComplimentary ? 'Payable (NC)' : 'Payable Total'}</span>
                <span className="font-mono">{formatPrice(finalTotal)}</span>
              </div>
              {earnedPoints > 0 && (
                <p className="text-right text-[11px] font-semibold text-[#c52031]">
                  Guest earns +{earnedPoints} loyalty {earnedPoints === 1 ? 'point' : 'points'}
                </p>
              )}
            </div>

            {!isPriv && discountAmount > 0 && needsOverride && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                Cashier discount limit is {formatPercent(cashierMaxDiscountPct)}%. Applying{' '}
                {formatPercent(effectiveDiscountPct)}% will ask for Manager/Admin Override PIN.
              </p>
            )}
            {(isPriv && (discountAmount > 0 || isComplimentary)) && (
              <label className="block space-y-1.5">
                <span className={labelClass}>Reason / audit note (optional)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  placeholder={isComplimentary ? 'e.g. Owner guest / tasting' : 'e.g. Regular guest discount'}
                  className={inputClass}
                />
              </label>
            )}

            <SubmitButton disabled={!discountValid} />
          </form>
        </section>
      </div>

      <ManagerOverrideModal
        open={overrideOpen}
        title="Discount Override"
        description={`Cashier limit is ${formatPercent(cashierMaxDiscountPct)}%. Enter Manager/Admin PIN and reason to approve ${formatPrice(discountAmount)} (${formatPercent(effectiveDiscountPct)}%) off ${formatPrice(subtotal)}.`}
        hasManagerPin={hasManagerPin}
        confirmLabel="Approve Discount & Save Bill"
        onCancel={() => setOverrideOpen(false)}
        onConfirm={(pin, reason) => {
          setOverridePin(pin)
          setDiscountReason(reason)
          setOverrideOpen(false)
          window.requestAnimationFrame(() => formRef.current?.requestSubmit())
        }}
      />
    </>
  )
}
