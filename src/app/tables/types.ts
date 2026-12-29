export type DiningTable = {
  id: string
  name: string
}

export type OrderItem = {
  menu_item_id: string | null
  variant_name?: string
  item_name: string
  unit_price: number | string
  quantity: number
}

export type AvailableMenuItem = {
  id: string
  name: string
  price: number | string
  category: string
  dietary_type?: string
  station?: string
  variants?: { name: string; price: number }[]
}
