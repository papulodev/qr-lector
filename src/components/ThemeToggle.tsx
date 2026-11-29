import { Button } from '@astryxdesign/core/Button'
import type { ResolvedColorMode } from '../hooks/useColorMode'

type ThemeToggleProps = {
  resolvedMode: ResolvedColorMode
  onToggle: () => void
}

export default function ThemeToggle({ resolvedMode, onToggle }: ThemeToggleProps) {
  const target: ResolvedColorMode = resolvedMode === 'dark' ? 'light' : 'dark'

  return (
    <Button
      label={target === 'dark' ? 'Activar modo oscuro' : 'Activar modo claro'}
      variant="ghost"
      size="sm"
      onClick={onToggle}
    />
  )
}
