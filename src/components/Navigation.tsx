import { useLocation } from 'react-router-dom'
import { TopNav, TopNavHeading, TopNavItem } from '@astryxdesign/core/TopNav'
import type { ResolvedColorMode } from '../hooks/useColorMode'
import ThemeToggle from './ThemeToggle'

type NavigationProps = {
  resolvedMode: ResolvedColorMode
  onToggleTheme: () => void
}

const navItems = [
  { path: '/', label: 'Escanear imagen' },
  { path: '/escanear-camara', label: 'Escanear con cámara' },
  { path: '/generar', label: 'Generar QR' },
] as const

function Navigation({ resolvedMode, onToggleTheme }: NavigationProps) {
  const { pathname } = useLocation()

  return (
    <TopNav
      label="Navegación principal"
      heading={<TopNavHeading heading="Lector QR" headingHref="/" />}
      startContent={navItems.map((item) => (
        <TopNavItem
          key={item.path}
          label={item.label}
          href={item.path}
          isSelected={pathname === item.path}
        />
      ))}
      endContent={<ThemeToggle resolvedMode={resolvedMode} onToggle={onToggleTheme} />}
    />
  )
}

export default Navigation
