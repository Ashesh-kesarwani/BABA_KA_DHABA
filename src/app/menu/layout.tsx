import type { ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'

export default function MenuLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
