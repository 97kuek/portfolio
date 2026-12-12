import {
  ChakraProvider,
  createSystem,
  defaultBaseConfig,
} from "@chakra-ui/react"
import type { ReactNode } from "react"

// Astro renders these components to HTML. Keep the site's reset and CSS
// variables instead of emitting Chakra's theme on every static component.
const system = createSystem(defaultBaseConfig, {
  preflight: false,
  disableLayers: true,
})

export default function StaticUI({ children }: { children: ReactNode }) {
  return <ChakraProvider value={system}>{children}</ChakraProvider>
}
