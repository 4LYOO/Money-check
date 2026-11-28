/**
 * Jeu d'icônes proposé pour les catégories (Lucide, trait fin). Aucun émoji.
 * Liste choisie à la main pour ne pas embarquer toute la bibliothèque.
 */
import {
  Baby, Banknote, Beer, Bike, BookOpen, Briefcase, Building2, Bus, Car, Coffee, CreditCard, Dumbbell,
  Ellipsis, Film, Flower2, Fuel, Gamepad2, Gift, GraduationCap, Hammer, HeartPulse, House, Lamp, Landmark,
  Leaf, Music, Palette, PawPrint, PiggyBank, Pill, Pizza, Plane, Repeat, Scissors, Shirt, ShoppingBag,
  ShoppingCart, Smartphone, Sofa, Sparkles, Stethoscope, Ticket, Train, TriangleAlert, Tv, Umbrella,
  UtensilsCrossed, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from 'lucide-react'

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  House, ShoppingCart, UtensilsCrossed, Car, Repeat, HeartPulse, Shirt, Sofa, Gamepad2, Gift, TriangleAlert,
  PiggyBank, Ellipsis, Zap, Wifi, Ticket, Bus, Train, Bike, Fuel, Dumbbell, BookOpen, Film, Music, Tv, Plane,
  Coffee, Beer, Pizza, ShoppingBag, Smartphone, Baby, PawPrint, GraduationCap, Pill, Stethoscope, Scissors,
  Wrench, Hammer, Lamp, Flower2, Leaf, Umbrella, Building2, Landmark, Briefcase, Banknote, CreditCard, Wallet,
  Palette, Sparkles,
}

export function categoryIcon(name: string): LucideIcon {
  return CATEGORY_ICONS[name] ?? Ellipsis
}
