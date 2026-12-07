export type AccentPresetId = 'indigo' | 'emerald' | 'cyan' | 'violet' | 'amber' | 'rose';

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  darkPrimary: string;
  darkHover: string;
  lightPrimary: string;
  lightHover: string;
  rgb: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'indigo',
    label: 'Indigo',
    darkPrimary: '#6366f1',
    darkHover: '#4f46e5',
    lightPrimary: '#4f46e5',
    lightHover: '#4338ca',
    rgb: '99, 102, 241',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    darkPrimary: '#10b981',
    darkHover: '#059669',
    lightPrimary: '#059669',
    lightHover: '#047857',
    rgb: '16, 185, 129',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    darkPrimary: '#06b6d4',
    darkHover: '#0891b2',
    lightPrimary: '#0891b2',
    lightHover: '#0e7490',
    rgb: '6, 182, 212',
  },
  {
    id: 'violet',
    label: 'Violet',
    darkPrimary: '#8b5cf6',
    darkHover: '#7c3aed',
    lightPrimary: '#7c3aed',
    lightHover: '#6d28d9',
    rgb: '139, 92, 246',
  },
  {
    id: 'amber',
    label: 'Amber',
    darkPrimary: '#f59e0b',
    darkHover: '#d97706',
    lightPrimary: '#d97706',
    lightHover: '#b45309',
    rgb: '245, 158, 11',
  },
  {
    id: 'rose',
    label: 'Crimson',
    darkPrimary: '#f43f5e',
    darkHover: '#e11d48',
    lightPrimary: '#e11d48',
    lightHover: '#be123c',
    rgb: '244, 63, 94',
  },
];

const ACCENT_STORAGE_KEY = 'zion_accent_preset';

export function getSavedAccentPreset(): AccentPresetId {
  try {
    const saved = localStorage.getItem(ACCENT_STORAGE_KEY) as AccentPresetId | null;
    if (saved && ACCENT_PRESETS.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {}
  return 'indigo';
}

export function applyAccentPreset(presetId: AccentPresetId, theme?: 'dark' | 'light' | string): void {
  if (typeof document === 'undefined') return;
  const preset = ACCENT_PRESETS.find((p) => p.id === presetId) || ACCENT_PRESETS[0];
  const isLight =
    theme === 'light' || document.documentElement.getAttribute('data-theme') === 'light';

  const primary = isLight ? preset.lightPrimary : preset.darkPrimary;
  const hover = isLight ? preset.lightHover : preset.darkHover;

  const root = document.documentElement.style;
  root.setProperty('--accent-primary', primary);
  root.setProperty('--accent-hover', hover);
  root.setProperty('--accent-glow', `rgba(${preset.rgb}, ${isLight ? '0.18' : '0.24'})`);
  root.setProperty('--accent-surface', `rgba(${preset.rgb}, ${isLight ? '0.10' : '0.12'})`);
  root.setProperty('--accent-border', `rgba(${preset.rgb}, ${isLight ? '0.26' : '0.28'})`);
  root.setProperty('--accent-text', isLight ? hover : '#f4f4f6');

  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, preset.id);
  } catch {}
}
