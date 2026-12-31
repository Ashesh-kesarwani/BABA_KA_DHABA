import type { ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'

export default function AccountingLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
