/**
 * ============================================================================
 * VOLTVOYAGE GLOBAL DESIGN SYSTEM
 * Theme: "OLED Cyber-Eco"
 * Concept: Premium, futuristic, battery-saving dark mode with high-contrast glowing accents.
 * Designed for High-Legibility during driving.
 * ============================================================================
 */

export const COLORS = {
  // ── Backgrounds (Depth & OLED saving) ──
  background: {
    primary: '#000000',   // True Black for main screens (Saves battery on OLED)
    card: '#111827',      // Deep Gray/Slate 900 for floating UI elements
    elevated: '#1F2937',  // Lighter Slate 800 for modals/dropdowns/popovers
  },
  
  // ── Accents (The "Energy" Colors) ──
  accent: {
    electricBlue: '#3B82F6', // Primary interactive color, signifies tech/routing/action
    ecoGreen: '#10B981',     // Success, regenerative braking, CO2 saved, high battery
    alertOrange: '#F59E0B',  // Low battery warnings, broken chargers, cautionary info
    dangerRed: '#EF4444',    // Critical battery, stop charging, major hardware faults
  },
  
  // ── Typography (High Legibility for Driving) ──
  text: {
    primary: '#F8FAFC',   // Crisp off-white for main headers and core numbers
    secondary: '#94A3B8', // Slate 400 for subtitles, descriptions, and timestamps
  }
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const BORDER_RADIUS = {
  sm: 8,        // Subtle rounding for tiny tags
  md: 16,       // Standard button and small card rounding
  lg: 24,       // Large floating panels and primary modals
  pill: 9999,   // Fully rounded (stadium style) for primary CTAs and avatars
};

export const SHADOWS = {
  // High-Tech Glow Effects (Neon Underglow)
  glowBlue: {
    shadowColor: COLORS.accent.electricBlue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8, // For Android
  },
  glowGreen: {
    shadowColor: COLORS.accent.ecoGreen,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  glowRed: {
    shadowColor: COLORS.accent.dangerRed,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  }
};

export const TYPOGRAPHY = {
  // Assuming a geometric system font (Inter/San Francisco)
  h1: {
    fontSize: 40,
    fontWeight: '900' as const,
    color: COLORS.text.primary,
    letterSpacing: -1,
  },
  h2: {
    fontSize: 24,
    fontWeight: '800' as const,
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
  }
};

/**
 * ============================================================================
 * BACKWARD COMPATIBILITY & LEGACY MAPPINGS
 * DO NOT DELETE THIS BLOCK DURING THE HACKATHON
 * Maps the new "Cyber-Eco" theme back to our existing UI components
 * so the entire app doesn't break instantly on import.
 * ============================================================================
 */

export const Colors = {
  primary: COLORS.accent.electricBlue,
  primaryLight: 'rgba(59, 130, 246, 0.15)',
  primaryMedium: 'rgba(59, 130, 246, 0.3)',
  primaryShadow: 'rgba(59, 130, 246, 0.4)',
  
  backgroundCore: COLORS.background.primary,
  backgroundGrouped: COLORS.background.card,
  backgroundElevated: COLORS.background.elevated,
  
  textPrimary: COLORS.text.primary,
  textSecondary: COLORS.text.secondary,
  
  green100: 'rgba(16, 185, 129, 0.2)',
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
  
  gradientStart: COLORS.accent.electricBlue,
  gradientMiddle: '#4F46E5', // Indigo transition
  gradientEnd: COLORS.accent.ecoGreen,
};

// Merge legacy spacing sizes with new scale
export const Spacing = { ...SPACING, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 }; 

export const BorderRadius = { ...BORDER_RADIUS, full: 9999, xl: 24 };

export const Shadows = {
  ...SHADOWS,
  sm: {
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 2,
  },
  md: {
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  lg: {
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
  },
  primaryGlow: SHADOWS.glowBlue,
};
