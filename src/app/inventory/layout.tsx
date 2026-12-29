import type { ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'

export default function InventoryLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
