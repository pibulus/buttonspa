// ===================================================================
// BUTTON CUSTOMIZATION TYPES - Complete button design system
// ===================================================================
// Comprehensive interface for all button appearance, behavior, and functionality

export type ButtonTheme = "minimal" | "warm" | "professional" | "lush";
export type ColorIntensity = "pastel" | "neon";
export type ButtonActionMode = "voice" | "webhook" | "log" | "link";
export type OutputFormat = "text" | "list" | "sections";

export interface ButtonActionConfig {
  mode: ButtonActionMode;
  // Voice mode
  customPrompt?: string;
  format?: OutputFormat;
  // Webhook mode
  webhookUrl?: string;
  webhookMethod?: "POST" | "GET";
  webhookInput?: "none" | "note";
  webhookPayload?: string;
  webhookNeedsAuth?: boolean;
  webhookNoCors?: boolean;
  // Local tap logger / counter mode
  logUnit?: string;
  logWithNote?: boolean;
  // Shortcut / deep-link skin mode
  linkUrl?: string;
  linkNewTab?: boolean;
}

export const defaultActionConfig: ButtonActionConfig = {
  mode: "voice",
  customPrompt: "",
  format: "text",
  webhookUrl: "",
  webhookMethod: "POST",
  webhookInput: "none",
  webhookPayload: "",
  webhookNeedsAuth: false,
  webhookNoCors: false,
  logUnit: "tap",
  logWithNote: false,
  linkUrl: "",
  linkNewTab: true,
};

const SAFE_LINK_PROTOCOLS = new Set([
  "https:",
  "http:",
  "shortcuts:",
  "mailto:",
  "tel:",
  "sms:",
]);

/** Validates an HTTP(S) webhook URL and rejects embedded credentials. */
export function sanitizeWebhookUrl(raw: string | undefined): string {
  const trimmed = String(raw || "").trim().slice(0, 600);
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    if (parsed.username || parsed.password) {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

/** Validates a safe deep-link / shortcut / web URL (blocks javascript:, data:, etc.). */
export function sanitizeActionLinkUrl(raw: string | undefined): string {
  const trimmed = String(raw || "").trim().slice(0, 600);
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_LINK_PROTOCOLS.has(parsed.protocol)) {
      return "";
    }
    return trimmed;
  } catch {
    return "";
  }
}

/** Resolves effective ButtonActionConfig with legacy `api` fallback. */
export function resolveButtonAction(
  customization: ButtonCustomization,
): ButtonActionConfig {
  const raw = customization.action;
  const mode: ButtonActionMode =
    raw?.mode === "webhook" || raw?.mode === "log" || raw?.mode === "link"
      ? raw.mode
      : "voice";
  const formatRaw = raw?.format ?? customization.api?.format;
  const format: OutputFormat = formatRaw === "list" || formatRaw === "sections"
    ? formatRaw
    : "text";
  return {
    ...defaultActionConfig,
    ...raw,
    mode,
    customPrompt: raw?.customPrompt ?? customization.api?.customPrompt ?? "",
    format,
  };
}

/** Strips unused mode fields so hosted `/b/[id]` URLs & QR codes stay compact. */
export function compactCustomizationForExport(
  customization: ButtonCustomization,
): ButtonCustomization {
  const resolved = resolveButtonAction(customization);
  let action: ButtonActionConfig;
  let api: ButtonCustomization["api"];

  switch (resolved.mode) {
    case "webhook":
      action = {
        mode: "webhook",
        webhookUrl: sanitizeWebhookUrl(resolved.webhookUrl),
        webhookMethod: resolved.webhookMethod === "GET" ? "GET" : "POST",
        webhookInput: resolved.webhookInput === "note" ? "note" : "none",
        ...(resolved.webhookPayload?.trim()
          ? { webhookPayload: resolved.webhookPayload.trim().slice(0, 1000) }
          : {}),
        ...(resolved.webhookNeedsAuth ? { webhookNeedsAuth: true } : {}),
        ...(resolved.webhookNoCors ? { webhookNoCors: true } : {}),
      };
      break;
    case "log":
      action = {
        mode: "log",
        logUnit: (resolved.logUnit || "tap").trim().slice(0, 40) || "tap",
        ...(resolved.logWithNote ? { logWithNote: true } : {}),
      };
      break;
    case "link":
      action = {
        mode: "link",
        linkUrl: sanitizeActionLinkUrl(resolved.linkUrl),
        ...(resolved.linkNewTab === false ? { linkNewTab: false } : {}),
      };
      break;
    case "voice":
    default: {
      const prompt = (resolved.customPrompt || "").trim().slice(0, 2000);
      action = {
        mode: "voice",
        ...(prompt ? { customPrompt: prompt } : {}),
        ...(resolved.format && resolved.format !== "text"
          ? { format: resolved.format }
          : {}),
      };
      if (prompt) {
        api = {
          customPrompt: prompt,
          format: resolved.format || "text",
        };
      }
      break;
    }
  }

  return {
    ...customization,
    action,
    ...(api ? { api } : { api: undefined }),
  };
}

// Smart contrast utility - determines if a color is light or dark
export function getSmartTextColor(backgroundColor: string): "black" | "white" {
  // Convert hex to RGB
  const hex = backgroundColor.replace("#", "");
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);

  // Calculate luminance using standard formula
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Return black for light colors, white for dark colors
  return luminance > 0.5 ? "black" : "white";
}

// Main customization interface - everything configurable about a button
export interface ButtonCustomization {
  // Visual Properties
  appearance: {
    theme: ButtonTheme;
    colorIntensity: ColorIntensity; // NEW: Pastel vs Neon toggle
    fillType: "solid" | "gradient";
    solidColor: string; // Hex color for solid fills
    shape: "circle" | "square";
    scale: number; // 0.5-2.0x multiplier (Size)
    roundness: number; // 0-50px border radius
    borderWidth: number; // 0-10px border thickness
    shadowType: "brutalist" | "diffused"; // Shadow style
    borderStyle: "solid" | "dashed" | "dotted" | "double"; // Border style
    gradient: {
      start: string; // Hex color for gradient start
      end: string; // Hex color for gradient end
      direction: number; // 0-360 degrees
    };
    textColor: "auto" | "black" | "white"; // Auto for smart contrast
  };

  // Interaction Effects
  interactions: {
    hoverEffect: "squish" | "grow" | "bright" | "tilt";
    clickAnimation: "none" | "bounce" | "shrink" | "spin" | "flash";
    textTransform: "none" | "uppercase" | "lowercase" | "capitalize";
    fontWeight: "normal" | "bold" | "light";

    // 🎮 JUICE CONTROLS - The secret sauce!
    squishPower: number; // 0-20% - How much buttons compress when pressed
    bounceFactor: number; // 0-15% - Overshoot amount on release
    hoverLift: number; // 0-10px - How much buttons lift on hover
    animationSpeed: number; // 0.5x-2x - Duration multiplier
    easingStyle: "bouncy" | "smooth" | "snappy"; // Preset easing curves
  };

  // Content Properties
  content: {
    type: "emoji" | "text" | "icon";
    value: string;
    label?: string; // Optional descriptive label
  };

  // Effects - LUSH modular magic!
  effects: EffectToggles;

  // Sound Configuration - NEW!
  sound: {
    enabled: boolean;
    type: "slate" | "amber" | "coral" | "sage" | "pearl";
    volume: number; // 0-100
  };

  // Recording Behavior - NEW!
  recording: {
    visualFeedback: "timer" | "pulse" | "glow" | "ring" | "none";
    showTimer: boolean;
    pulseIntensity: number; // 0-100
    ringColor: string;
    keepSize: boolean; // Prevent layout shift
  };

  // Action configuration (voice, webhook, log, link)
  action?: ButtonActionConfig;

  // Legacy API Configuration (kept for backward-compatible /b/[id] links)
  api?: {
    customPrompt: string;
    // Output shape the exported button requests from /api/transcribe so it
    // can render checklists/sections instead of a flat blob. Rides along
    // with customPrompt through the whole export chain.
    format?: OutputFormat;
  };
}

// Theme system definition
export interface ThemeDefinition {
  name: string;
  icon: string;
  description: string;
  colors: {
    background: string;
    text: string;
    border: string;
    shadow: string;
  };
}

// Slider control configuration
export interface SliderDefinition {
  id: keyof ButtonCustomization["appearance"];
  label: string;
  icon: string;
  min: number;
  max: number;
  step?: number;
  unit: string;
  property: string;
  preview: (value: number) => string;
}

// ===================================================================
// EFFECT SYSTEM - Modular visual effects
// ===================================================================

// Available visual effects (some conflict with each other)
export interface EffectToggles {
  // Movement effects (only one at a time)
  breathing: boolean;
  bounce: boolean;

  // Visual effects
  glow: boolean;
  shadow: boolean; // Adds shadow (buttons start flat)
  shine: boolean; // Moving shine/gloss effect
  pulse: boolean; // Pulsing opacity effect

  // Legacy effects (kept for compatibility but not shown in UI)
  wiggle?: boolean;
  rainbow?: boolean;
  rainbowGlow?: boolean;
  sparkle?: boolean;
}

export const defaultEffects: EffectToggles = {
  breathing: true, // starts with breathing
  bounce: false,
  glow: false,
  shadow: true, // buttons start WITH shadow by default
  shine: false,
  pulse: false,
};

// ===================================================================
// DEFAULTS & PRESETS
// ===================================================================

// Default button configuration (warm, satisfying rectangular button)
export const defaultCustomization: ButtonCustomization = {
  appearance: {
    theme: "warm",
    colorIntensity: "pastel", // Default to pastel
    fillType: "gradient",
    solidColor: "#ff60e0",
    shape: "square",
    scale: 1.0,
    roundness: 16,
    borderWidth: 4,
    shadowType: "brutalist",
    borderStyle: "solid",
    gradient: {
      start: "#f8c2cc", // Softer pink start
      end: "#f0d1a8", // Softer peach end
      direction: 135, // Diagonal
    },
    textColor: "auto", // Smart contrast
  },
  interactions: {
    hoverEffect: "squish",
    clickAnimation: "bounce",
    textTransform: "none",
    fontWeight: "bold",

    // Default juice settings - tasteful and smooth
    squishPower: 6, // 6% squish (more subtle)
    bounceFactor: 4, // 4% bounce (more subtle)
    hoverLift: 2, // 2px lift (more subtle)
    animationSpeed: 1.0, // Normal speed
    easingStyle: "smooth", // Smooth feel by default
  },
  content: {
    type: "text",
    value: "Boop me!",
    label: "Voice Button",
  },
  effects: defaultEffects,
  sound: {
    enabled: true,
    type: "slate",
    volume: 70,
  },
  recording: {
    visualFeedback: "timer",
    showTimer: true,
    pulseIntensity: 80,
    ringColor: "transparent",
    keepSize: true,
  },
};

// Available theme presets
export const buttonThemes: Record<ButtonTheme, ThemeDefinition> = {
  minimal: {
    name: "Clean",
    icon: "⚪",
    description: "Simple & elegant",
    colors: {
      background: "bg-gray-100 hover:bg-gray-200",
      text: "text-gray-800",
      border: "border-2 border-gray-300",
      shadow: "shadow-lg hover:shadow-xl",
    },
  },

  warm: {
    name: "Warm",
    icon: "🧡",
    description: "Cozy gradients",
    colors: {
      background: "",
      text: "text-white",
      border: "border-0",
      shadow: "shadow-lg hover:shadow-xl",
    },
  },

  professional: {
    name: "Pro",
    icon: "💼",
    description: "Business ready",
    colors: {
      background: "",
      text: "text-white",
      border: "border-0",
      shadow: "shadow-lg hover:shadow-xl",
    },
  },

  lush: {
    name: "Lush",
    icon: "✨",
    description: "Rich & vibrant",
    colors: {
      background: "",
      text: "text-white",
      border: "border-0",
      shadow: "shadow-xl hover:shadow-2xl",
    },
  },
};

// Main slider controls (size, roundness, border thickness)
export const sliderConfig: SliderDefinition[] = [
  {
    id: "scale",
    label: "Size",
    icon: "📏",
    min: 0.5,
    max: 2.0,
    step: 0.1,
    unit: "x",
    property: "--button-scale",
    preview: (value) => `scale-[${value}]`,
  },
  {
    id: "roundness",
    label: "Roundness",
    icon: "⭕",
    min: 0,
    max: 50,
    unit: "px",
    property: "--button-roundness",
    preview: (value) => `rounded-[${value}px]`,
  },
  {
    id: "borderWidth",
    label: "Thickness",
    icon: "🖼️",
    min: 0,
    max: 10,
    unit: "px",
    property: "--button-border",
    preview: (value) => `border-[${value}px]`,
  },
];

// ===================================================================
// COLOR INTENSITY SYSTEM - Pastel vs Neon palettes
// ===================================================================

export const colorPalettes = {
  pastel: {
    // Soft, gentle colors
    pink: {
      solid: "#f8c2cc",
      gradientStart: "#f8c2cc",
      gradientEnd: "#f0d1a8",
    },
    blue: {
      solid: "#b3d9ff",
      gradientStart: "#b3d9ff",
      gradientEnd: "#d4b3ff",
    },
    green: {
      solid: "#c2f0c2",
      gradientStart: "#c2f0c2",
      gradientEnd: "#b3e5fc",
    },
    purple: {
      solid: "#d4b3ff",
      gradientStart: "#d4b3ff",
      gradientEnd: "#f8c2cc",
    },
    orange: {
      solid: "#ffcc99",
      gradientStart: "#ffcc99",
      gradientEnd: "#ffd9b3",
    },
    yellow: {
      solid: "#fff2b3",
      gradientStart: "#fff2b3",
      gradientEnd: "#ffcc99",
    },
  },
  neon: {
    // Electric, vibrant colors
    pink: {
      solid: "#ff1493",
      gradientStart: "#ff1493",
      gradientEnd: "#ff6347",
    },
    blue: {
      solid: "#00ffff",
      gradientStart: "#00ffff",
      gradientEnd: "#1e90ff",
    },
    green: {
      solid: "#00ff00",
      gradientStart: "#00ff00",
      gradientEnd: "#32cd32",
    },
    purple: {
      solid: "#8a2be2",
      gradientStart: "#8a2be2",
      gradientEnd: "#ff1493",
    },
    orange: {
      solid: "#ff4500",
      gradientStart: "#ff4500",
      gradientEnd: "#ffa500",
    },
    yellow: {
      solid: "#ffff00",
      gradientStart: "#ffff00",
      gradientEnd: "#ff4500",
    },
  },
};

// Helper to get colors based on intensity setting
export function getColorForIntensity(
  colorIntensity: ColorIntensity,
  colorName: keyof typeof colorPalettes.pastel = "pink",
) {
  return colorPalettes[colorIntensity][colorName];
}

// ===================================================================
// UTILITY FUNCTIONS - Style generation and helpers
// ===================================================================

// Generate CSS custom properties for dynamic styling
export function generateButtonStyles(
  customization: ButtonCustomization,
): Record<string, string> {
  const { gradient, colorIntensity, fillType } = customization.appearance;

  // Auto-enhance colors based on intensity (only if gradient is used)
  const enhancedGradient = fillType === "gradient" && gradient
    ? {
      start: enhanceColorForIntensity(gradient.start, colorIntensity),
      end: enhanceColorForIntensity(gradient.end, colorIntensity),
      direction: gradient.direction,
    }
    : null;

  return {
    // CSS custom properties for real-time updates
    "--button-radius": `${customization.appearance.roundness}px`,
    "--button-scale": customization.appearance.scale.toString(),

    // Enhanced gradient background with intensity
    background: customization.appearance.fillType === "solid"
      ? enhanceColorForIntensity(
        customization.appearance.solidColor,
        colorIntensity,
      )
      : enhancedGradient
      ? `linear-gradient(${enhancedGradient.direction}deg, ${enhancedGradient.start}, ${enhancedGradient.end})`
      : "#ff60e0",

    // Border styling
    borderColor: "#000000",
    borderWidth: `${customization.appearance.borderWidth}px`,

    // Neon glow effect for neon mode
    ...(colorIntensity === "neon" && enhancedGradient && {
      boxShadow:
        `0 0 20px ${enhancedGradient.start}80, 0 4px 8px rgba(0,0,0,0.3)`,
      filter: "saturate(1.2) brightness(1.1)",
    }),
  };
}

// Helper functions for color intensity
function enhanceColorForIntensity(
  color: string,
  intensity: ColorIntensity,
): string {
  if (intensity === "neon") {
    // For neon, we boost saturation and brightness
    return color; // Keep original for now, could add HSL manipulation
  }
  return color; // Pastel stays as-is
}

export function generateButtonClasses(
  customization: ButtonCustomization,
): string {
  const _theme = buttonThemes[customization.appearance.theme];

  const dynamicClasses = [
    "rounded-[var(--button-radius)]",
    "scale-[var(--button-scale)]",
    "saturate-[var(--button-saturation)]",
  ];

  return [
    // Base classes
    "inline-flex items-center justify-center font-black focus:outline-none",
    "transition-all duration-100 ease-out",
    "border-4 border-black", // Brutalist thick borders

    // Typography - chonky and cute
    "text-2xl tracking-tight",

    // Theme classes
    "text-black", // Always black text for contrast

    // Dynamic classes
    ...dynamicClasses,
  ].join(" ");
}
