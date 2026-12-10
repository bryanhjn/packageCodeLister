/**
 * 设计令牌：基于 Material Design 3 + 设计稿配色（橙主色 / 浅灰底 / 大圆角）
 */
export const colors = {
  primary: '#FF6B2C',
  primaryLight: '#FF8A4C',
  primarySoft: '#FFE8DC',
  primarySofter: '#FFF4EC',
  background: '#F6F7FB',
  surface: '#FFFFFF',
  surfaceVariant: '#F1F3F8',
  text: '#1C1E26',
  textSecondary: '#8A8F9E',
  textTertiary: '#B4B8C4',
  success: '#22C55E',
  successSoft: '#DCFCE7',
  danger: '#EF4444',
  dangerSoft: '#FEE2E2',
  info: '#6366F1',
  border: '#ECEEF3',
  overlay: 'rgba(20, 22, 30, 0.45)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 26,
  display: 32,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** 阴影层级（MD3 elevation 借鉴，柔和） */
export const shadow = {
  card: {
    shadowColor: '#1C1E26',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  fab: {
    shadowColor: '#FF6B2C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  modal: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
} as const;

/** 勾选确认倒计时（毫秒） */
export const CONFIRM_DURATION_MS = 1500;
