'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquareText,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import type { NavItem } from '@/lib/navigation'
import { cn } from '@/lib/utils'

const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  '/dashboard': LayoutDashboard,
  '/students': GraduationCap,
  '/parents': UserRound,
  '/teachers': Users,
  '/classes': BookOpen,
  '/attendance': ClipboardCheck,
  '/exams': FileText,
  '/notes': MessageSquareText,
  '/results': Award,
  '/announcements': Megaphone,
  '/reports': BarChart3,
  '/accounts': ShieldCheck,
}

function isSubNavActive(subHref: string, pathname: string, currentView: string | null) {
  const [targetPath, query] = subHref.split('?')
  if (pathname !== targetPath) return false
  const targetView = query ? new URLSearchParams(query).get('view') : null
  return targetView ? currentView === targetView : !currentView
}

export function AppNav({
  items,
  userName,
  roleLabel,
}: {
  items: NavItem[]
  userName: string
  roleLabel: string
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentView = searchParams.get('view')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openHref, setOpenHref] = useState<string | null>(() => {
    const active = items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    return active?.href ?? null
  })

  useEffect(() => {
    const active = items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    if (active) setOpenHref(active.href)
  }, [pathname, items])

  function toggleSection(href: string) {
    setOpenHref((prev) => (prev === href ? null : href))
  }

  const navLinks = (
    <nav aria-label="Main" className="grid gap-1 px-3 py-4">
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)
        const Icon = NAV_ICONS[item.href]
        const hasChildren = Boolean(item.children && item.children.length > 0)
        const isOpen = openHref === item.href

        return (
          <div key={item.href} className="grid gap-0.5">
            <div className="flex items-center gap-1">
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setOpenHref(item.href)
                  setMobileOpen(false)
                }}
                className={cn(
                  'flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {Icon ? <Icon className="size-4 shrink-0" /> : null}
                <span className="truncate">{item.label}</span>
              </Link>
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleSection(item.href)}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${item.label} submenu`}
                  aria-expanded={isOpen}
                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                </button>
              ) : null}
            </div>

            {hasChildren && isOpen ? (
              <ul className="ml-4 grid gap-0.5 border-l border-border pl-3 py-1">
                {item.children!.map((sub) => {
                  const subActive = isSubNavActive(sub.href, pathname, currentView)
                  return (
                    <li key={sub.href}>
                      <Link
                        href={sub.href}
                        aria-current={subActive ? 'page' : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          'block truncate rounded-md px-2.5 py-1.5 text-xs transition-colors',
                          subActive
                            ? 'bg-accent font-medium text-accent-foreground'
                            : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                        )}
                      >
                        {sub.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
        )
      })}
    </nav>
  )

  const userFooter = (
    <div className="mt-auto grid gap-3 border-t p-4">
      <div className="min-w-0 text-sm leading-tight">
        <p className="truncate font-medium">{userName}</p>
        <p className="text-xs text-muted-foreground">{roleLabel}</p>
      </div>
      <div className="grid gap-2">
        <ThemeToggle className="w-full" />
        <SignOutButton className="w-full" />
      </div>
    </div>
  )

  return (
    <>
      <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:hidden">
        <Link href="/dashboard" className="font-semibold tracking-tight text-primary">
          Campus
        </Link>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </Button>
      </header>

      {mobileOpen ? (
        <div className="border-b bg-card md:hidden">
          {navLinks}
          {userFooter}
        </div>
      ) : null}

      <aside className="hidden w-64 shrink-0 border-r bg-card md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <div className="flex h-14 items-center border-b px-5">
          <Link href="/dashboard" className="text-lg font-semibold tracking-tight text-primary">
            Campus
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">{navLinks}</div>
        {userFooter}
      </aside>
    </>
  )
}
