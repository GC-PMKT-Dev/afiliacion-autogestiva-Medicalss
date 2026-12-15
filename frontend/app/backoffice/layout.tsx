import { RequireRole } from '@/components/auth/require-role'
import { BackofficeSidebar } from '@/components/backoffice/backoffice-sidebar'
import { BackofficeHeader } from '@/components/backoffice/backoffice-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { ROLES } from '@/lib/config'

export default function BackofficeLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allowedRoles={[ROLES.BACK_OFFICE]}>
      <SidebarProvider>
        <BackofficeSidebar />
        <SidebarInset>
          <BackofficeHeader />
          <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </RequireRole>
  )
}
