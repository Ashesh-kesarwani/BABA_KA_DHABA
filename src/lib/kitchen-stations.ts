export const KITCHEN_STATIONS = [
  'tandoor',
  'curry',
  'chinese',
  'beverage',
  'dessert',
  'kitchen',
  'bar',
  'bakery',
] as const

export type KitchenStation = (typeof KITCHEN_STATIONS)[number]

export const STATION_META: Record<KitchenStation, { label: string; badgeClass: string }> = {
  tandoor: { label: 'Tandoor', badgeClass: 'bg-orange-100 text-orange-800 border border-orange-200' },
  curry: { label: 'Curry', badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200' },
  chinese: { label: 'Chinese', badgeClass: 'bg-red-100 text-red-700 border border-red-200' },
  beverage: { label: 'Beverage', badgeClass: 'bg-sky-100 text-sky-800 border border-sky-200' },
  dessert: { label: 'Dessert', badgeClass: 'bg-pink-100 text-pink-800 border border-pink-200' },
  kitchen: { label: 'Main Kitchen', badgeClass: 'bg-cream text-ink/75 border border-ink/15' },
  bar: { label: 'Bar', badgeClass: 'bg-purple-100 text-purple-800 border border-purple-200' },
  bakery: { label: 'Bakery', badgeClass: 'bg-yellow-100 text-yellow-800 border border-yellow-200' },
}

export const PRIMARY_STATIONS: KitchenStation[] = [
  'tandoor',
  'curry',
  'chinese',
  'beverage',
  'dessert',
  'kitchen',
  'bar',
  'bakery',
]

export function isValidKitchenStation(value: string): value is KitchenStation {
  return (KITCHEN_STATIONS as readonly string[]).includes(value)
}

export function getStationLabel(station?: string | null): string {
  if (station && isValidKitchenStation(station)) return STATION_META[station].label
  return 'Main Kitchen'
}

export function getStationBadgeClass(station?: string | null): string {
  if (station && isValidKitchenStation(station)) return STATION_META[station].badgeClass
  return STATION_META.kitchen.badgeClass
}

export function resolveItemStation(
  variantStation?: string | null,
  parentStation?: string | null,
): KitchenStation {
  if (variantStation && isValidKitchenStation(variantStation)) return variantStation
  if (parentStation && isValidKitchenStation(parentStation)) return parentStation
  return 'kitchen'
}
