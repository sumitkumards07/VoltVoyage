/**
 * ============================================================================
 * ELECTROGO GLOBAL DESIGN SYSTEM
 * Theme: "OLED Cyber-Eco"
 * ──────────────────────────────────────────────────────────────────────────
 * Premium, futuristic, battery-saving dark mode with high-contrast
 * neon accents. Designed for automotive dashboard aesthetics and
 * maximum legibility during driving.
 *
 * Design Pillars:
 *   1. True OLED Black — saves battery, creates infinite depth
 *   2. Electric Blue (#3B82F6) — tech/routing/interactive
 *   3. Eco Green (#10B981) — regeneration/success/sustainability
 *   4. Neon Glow Shadows — premium underglow on CTAs and cards
 * ============================================================================
 */

// ═══════════════════════════════════════════════════════════════════════════
// 1. CORE COLOR PALETTE
// ═══════════════════════════════════════════════════════════════════════════

export const COLORS = {
  // ── Backgrounds (True OLED Black & Depth) ──
  background: {
    primary: '#000000',   // True OLED black — saves battery, infinite depth
    card: '#111827',      // Gray-900: Floating UI elements/cards
    elevated: '#1F2937',  // Gray-800: Modals, dropdowns, selected states
    surface: '#0A0F1A',   // Near-black surface for subtle layering
  },

  // ── Accents (Energy Colors) ──
  accent: {
    electricBlue: '#3B82F6',  // Blue-500: Main interactive, tech/routing
    ecoGreen: '#10B981',      // Emerald-500: Success, regeneration, CO₂ saved
    alertOrange: '#F59E0B',   // Amber-500: Warnings, broken chargers
    dangerRed: '#EF4444',     // Red-500: Low battery, critical errors
    violet: '#8B5CF6',        // Violet-500: Premium features, pro badges
  },

  // ── Typography (High Legibility for Drivers) ──
  text: {
    primary: '#F8FAFC',    // Slate-50: Crisp off-white for headers
    secondary: '#94A3B8',  // Slate-400: Subtitles, timestamps, labels
    muted: '#64748B',      // Slate-500: Disabled text, placeholders
    inverse: '#000000',    // For text on light backgrounds
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// 2. SPACING SCALE (4px base)
// ═══════════════════════════════════════════════════════════════════════════

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

// ═══════════════════════════════════════════════════════════════════════════
// 3. BORDER RADIUS (Smooth automotive curves)
// ═══════════════════════════════════════════════════════════════════════════

export const BORDER_RADIUS = {
  sm: 8,       // Subtle rounding for tags, chips
  md: 16,      // Standard cards, buttons
  lg: 24,      // Large floating panels, modals
  xl: 32,      // Hero cards, prominent CTAs
  pill: 9999,  // Fully rounded (stadium) for avatars, FABs
};

// ═══════════════════════════════════════════════════════════════════════════
// 4. NEON GLOW SHADOW EFFECTS
// ═══════════════════════════════════════════════════════════════════════════

export const SHADOWS = {
  // ── Neon Underglow (colored shadows for premium feel) ──
  glowBlue: {
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  glowGreen: {
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 8,
  },
  glowRed: {
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  glowOrange: {
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  glowViolet: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 8,
  },

  // ── Standard (matte depth) ──
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// 5. TYPOGRAPHY SCALE
// ═══════════════════════════════════════════════════════════════════════════

export const TYPOGRAPHY = {
  h1: {
    fontSize: 40,
    fontWeight: '900' as const,
    color: COLORS.text.primary,
    letterSpacing: -1.5,
  },
  h2: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: COLORS.text.primary,
    letterSpacing: -0.5,
  },
  h3: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: COLORS.text.primary,
  },
  body: {
    fontSize: 16,
    fontWeight: '500' as const,
    color: COLORS.text.primary,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: COLORS.text.secondary,
    letterSpacing: 0.5,
  },
  mono: {
    fontSize: 12,
    fontWeight: '500' as const,
    color: COLORS.accent.ecoGreen,
    fontFamily: 'monospace',
    letterSpacing: 0.3,
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// 6. BACKWARD COMPATIBILITY — LEGACY MAPPINGS
// ──────────────────────────────────────────────────────────────────────────
// Maps the new Cyber-Eco theme to existing component imports.
// DO NOT DELETE during the hackathon — keeps all screens working.
// ═══════════════════════════════════════════════════════════════════════════

export const Colors = {
  primary: COLORS.accent.electricBlue,
  primaryLight: 'rgba(59, 130, 246, 0.1)',
  primaryMedium: 'rgba(59, 130, 246, 0.2)',
  primaryShadow: 'rgba(59, 130, 246, 0.3)',

  backgroundCore: COLORS.background.primary,
  backgroundGrouped: COLORS.background.card,
  backgroundElevated: COLORS.background.elevated,

  textPrimary: COLORS.text.primary,
  textSecondary: COLORS.text.secondary,

  green100: 'rgba(16, 185, 129, 0.1)',
  green500: COLORS.accent.ecoGreen,
  green600: '#059669',
  red500: COLORS.accent.dangerRed,

  backgroundLight: COLORS.background.primary,
  backgroundDark: COLORS.background.primary,
  white: '#FFFFFF',
  black: '#000000',
  slate50: '#000000',
  slate100: '#111827',
  slate200: '#1F2937',
  slate300: '#374151',
  slate400: COLORS.text.secondary,
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',

  gradientStart: '#1E3A8A',
  gradientMiddle: '#312E81',
  gradientEnd: '#064E3B',
};

export const Spacing = { ...SPACING, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const BorderRadius = { ...BORDER_RADIUS, full: 9999, xl: 24 };

export const Shadows = {
  ...SHADOWS,
  primaryGlow: SHADOWS.glowBlue,
};
