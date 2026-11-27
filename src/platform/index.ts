// Platform: browser integration that the domain core must not touch, such as localStorage,
// reading the injected document and content hashing. The storage wrapper arrives in #25.
export {
  loadThemePreference,
  onSystemThemeChange,
  saveThemePreference,
  systemTheme,
  type Theme,
  type ThemePreference,
} from './themePreference'
