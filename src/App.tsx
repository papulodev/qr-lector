import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppShell } from '@astryxdesign/core/AppShell'
import { Theme } from '@astryxdesign/core/theme'
import { LinkProvider } from '@astryxdesign/core/Link'
import { VStack } from '@astryxdesign/core/Stack'
import Navigation from './components/Navigation'
import ScanPage from './pages/ScanPage'
import GeneratePage from './pages/GeneratePage'
import CameraPage from './pages/CameraPage'
import { useColorMode } from './hooks/useColorMode'
import { themes, defaultThemeSlug } from './astryx-themes'

function App() {
  const { mode, resolvedMode, toggle } = useColorMode()

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      <BrowserRouter>
        <LinkProvider component={Link}>
          <AppShell
            height="auto"
            variant="surface"
            contentPadding={6}
            topNav={
              <Navigation resolvedMode={resolvedMode} onToggleTheme={toggle} />
            }
          >
            <VStack data-app-content width="100%" maxWidth="120ch" gap={0}>
              <Routes>
                <Route path="/" element={<ScanPage />} />
                <Route path="/generar" element={<GeneratePage />} />
                <Route path="/escanear-camara" element={<CameraPage />} />
              </Routes>
            </VStack>
          </AppShell>
        </LinkProvider>
      </BrowserRouter>
    </Theme>
  )
}

export default App
