import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Megaphone, CheckSquare, Users, ShieldCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermission } from '@/lib/permissions';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/approvals', label: 'Approval Queue', icon: CheckSquare },
  { to: '/creators', label: 'Creators', icon: Users },
];

export function Sidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const canAdmin = usePermission('admin:roles');

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={onMobileClose} />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-sidebar-background text-sidebar-foreground transition-transform md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-500 font-heading text-sm font-bold text-brand-950">
              S
            </span>
            <div className="leading-tight">
              <div className="font-heading text-sm font-semibold">SICWO</div>
              <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">
                Sulphur Campaign Ops
              </div>
            </div>
          </div>
          <button className="md:hidden" onClick={onMobileClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV.map((item) => (
            <NavItem key={item.to} {...item} onClick={onMobileClose} />
          ))}
          {canAdmin && (
            <>
              <div className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                Admin
              </div>
              <NavItem to="/admin/roles" label="Roles & Access" icon={ShieldCheck} onClick={onMobileClose} />
            </>
          )}
        </nav>

        <div className="px-4 py-3 text-[10px] text-sidebar-foreground/40">v0.1.0 · Phase 1</div>
      </aside>
    </>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  onClick,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  onClick: () => void;
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-sidebar-primary text-sidebar-primary-foreground'
            : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )
      }
    >
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  );
}
