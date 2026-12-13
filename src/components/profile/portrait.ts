import cover from "@/assets/photos/hello-workspace.png"
import { PROFILE_AVATAR_WIDTH } from "@/lib/layout"

// The portrait occupies the right-hand square of the introduction cover.
export const portrait = {
  src: cover,
  width: PROFILE_AVATAR_WIDTH,
  height: PROFILE_AVATAR_WIDTH,
  fit: "cover",
  position: "right",
  format: "webp",
} as const
