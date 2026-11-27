import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { selectResolvedTheme, useAppStore } from '@/store'

export function ThemeToggle() {
  const theme = useAppStore(selectResolvedTheme)
  const setTheme = useAppStore((s) => s.setTheme)
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} theme`
  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      aria-label={label}
      title={label}
      onClick={() => setTheme(next)}
    >
      {theme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )
}
