// Shared line icons: 24px grid, 1.75 stroke, round caps, colour from currentColor. Decorative only (aria-hidden);
// the control or text next to an icon carries its name. Replaces the text characters (→ ← ✕ × ≡ ✓ ! ?) used as icons.
import type { ReactNode, SVGProps } from 'react'

type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, 'children'>
const icon = (paths: ReactNode) => function Icon({ size = 20, ...rest }: IconProps) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>{paths}</svg>
}

export const ArrowRightIcon = icon(<path d="M5 12h14M13 6l6 6-6 6" />)
export const ArrowLeftIcon = icon(<path d="M19 12H5M11 6l-6 6 6 6" />)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const MenuIcon = icon(<path d="M4 7h16M4 12h16M4 17h16" />)
export const CheckIcon = icon(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const AlertIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></>)
// Guide me: a compass.
export const CompassIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>)
// Surprise me: a die.
export const DiceIcon = icon(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" strokeWidth={2.5} /></>)
// Browse all: a grid of cards.
export const GridIcon = icon(<><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>)
// Use what I have: a basket.
export const BasketIcon = icon(<path d="M5 10h14l-1.5 9h-11zM9 10l3-5 3 5" />)

// Party Planner: people, drinks, money each, and what can be done with a plan.
export const PeopleIcon = icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 5a3.3 3.3 0 0 1 0 6.2M18 14.5c1.9.8 3.1 2.5 3.5 5" /></>)
export const GlassIcon = icon(<path d="M4.5 5h15L12 13zM12 13v7M8 20h8" />)
export const WalletIcon = icon(<><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16.5 14.5h.01" /></>)
export const SwapIcon = icon(<path d="M4 8.5h14M14.5 5l3.5 3.5L14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19" />)
export const EditIcon = icon(<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3" />)
export const ShareIcon = icon(<path d="M12 15V4M8 7.5L12 4l4 3.5M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />)
export const CopyIcon = icon(<><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" /><path d="M15.5 5.5A2 2 0 0 0 13.5 4H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 1.5 2" /></>)
export const PrintIcon = icon(<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z" />)
export const RestartIcon = icon(<path d="M4.5 12a7.5 7.5 0 1 0 2.5-5.6M4.5 4v4.5H9" />)
// Find a Drink: vibes, then tastes.
export const ChillIcon = icon(<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2" />)
export const PartyIcon = icon(<path d="M4 20L8.5 8.5l7 7zM14 9c0-2 1-3.5 3-3.5M16 12c1.5-1 3.5-1 4.5 0M12 6V3.5M18.5 4h.01M20.5 8.5h.01" />)
export const SunsetIcon = icon(<path d="M3 17h18M6.5 20.5h11M7 17a5 5 0 0 1 10 0M12 5v3.5M4.5 9.5l2 2M19.5 9.5l-2 2" />)
export const MoonIcon = icon(<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10zM17 4.5v3M15.5 6h3" />)
export const HeartIcon = icon(<path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" />)
export const BoltIcon = icon(<path d="M13 3L5 13.5h6L10.5 21 19 10.5h-6z" />)
export const FeatherIcon = icon(<path d="M5 19L15 9M19 5c-5-1-11 2-11 8v3h3c6 0 9-6 8-11z" />)
export const WaveIcon = icon(<path d="M3 9.5c3-3 6-3 9 0s6 3 9 0M3 15.5c3-3 6-3 9 0s6 3 9 0" />)
export const SnowIcon = icon(<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />)
export const DropIcon = icon(<path d="M12 3.5s6.5 6.5 6.5 11a6.5 6.5 0 0 1-13 0c0-4.5 6.5-11 6.5-11zM9 15a3 3 0 0 0 3 3" />)
export const ScalesIcon = icon(<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z" />)
// Reviews. Filled with CSS when it counts.
export const StarIcon = icon(<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />)
