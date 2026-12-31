export type Category = {
  id: string
  name: string
}

export type MenuItem = {
  id: string
  category_id: string
  name: string
  price: number | string
  available: boolean
  outletAvailable?: boolean
}
