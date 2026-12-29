export type DiningTable = {
  id: string
  name: string
}

export type OrderItem = {
  menu_item_id: string | null
  item_name: string
  unit_price: number | string
  quantity: number
}

export type AvailableMenuItem = {
  id: string
  name: string
  price: number | string
  category: string
}
