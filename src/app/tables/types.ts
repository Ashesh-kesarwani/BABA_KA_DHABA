export type DiningTable = {
  id: string
  name: string
  section?: string | null
  seats?: number | null
}

export type OrderItem = {
  menu_item_id: string | null
  variant_id?: string
  variant_name?: string
  item_name: string
  notes?: string
  unit_price: number | string
  quantity: number
}

export type AvailableMenuVariant = {
  id: string
  name: string
  price: number
  kitchen_station?: string | null
}

export type AvailableMenuItem = {
  id: string
  name: string
  price: number | string
  category: string
  dietary_type?: string
  station?: string
  variants?: AvailableMenuVariant[]
}
