import { Crown, Hammer, Home, Swords } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', Icon: Home },
  { to: '/battle', label: 'War Camp', Icon: Swords },
  { to: '/village', label: "Builder's Forge", Icon: Hammer },
  { to: '/account', label: "Chief's Hall", Icon: Crown },
];
