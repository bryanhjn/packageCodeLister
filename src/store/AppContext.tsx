import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import * as Haptics from 'expo-haptics';

import { getDatabase } from '../db/database';
import {
  getDonePackages,
  getPendingPackages,
  getSetting,
  insertPackage,
  markDone,
  markPending,
  setSetting,
  updateNote,
} from '../db/packageRepo';
import type { PackageRecord } from '../db/packageRepo';
import {
  DEFAULT_ENABLED_FORMAT_IDS,
  DEFAULT_LOCATION_KEYWORDS,
  SETTINGS_KEYS,
} from '../constants/formats';
import { loadMatchConfig, scanRecentSms } from '../sms/scanPipeline';
import { passesKeywordFilter } from '../sms/matchEngine';
import type { MatchConfig } from '../sms/matchEngine';
import { checkSmsPermissions, requestSmsPermissions } from '../sms/smsReader';
import { subscribeCapturedNotifications, subscribeNewSms } from '../sms/smsListener';
import { CONFIRM_DURATION_MS } from '../theme';

export interface AppContextValue {
  pendingPackages: PackageRecord[];
  donePackages: PackageRecord[];
  confirmingIds: number[];
  config: MatchConfig;
  scanning: boolean;
  toast: string | null;
  refresh: () => void;
  toggleConfirm: (id: number) => void;
  saveNote: (id: number, note: string) => void;
  restorePending: (id: number) => void;
  addPackageManual: (code: string, location: string, note: string, body?: string) => void;
  scan: (silent?: boolean) => Promise<void>;
  updateConfig: (next: Partial<MatchConfig>) => void;
  ensurePermission: () => Promise<boolean>;
  showToast: (message: string) => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必须在 <AppProvider> 内使用');
  }
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [pendingPackages, setPending] = useState<PackageRecord[]>([]);
  const [donePackages, setDone] = useState<PackageRecord[]>([]);
  const [confirmingIds, setConfirmingIds] = useState<number[]>([]);
  const [config, setConfig] = useState<MatchConfig>(() => ({
    enabledFormatIds: [...DEFAULT_ENABLED_FORMAT_IDS],
    locationKeywords: [...DEFAULT_LOCATION_KEYWORDS],
  }));
  const [scanning, setScanning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const lastAutoScanAtRef = useRef(0);
  const lastKeywordsRef = useRef<string | null>(null);

  const refresh = useCallback(() => {
    setPending(getPendingPackages());
    setDone(getDonePackages());
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const ensurePermission = useCallback(async () => {
    const result = await requestSmsPermissions();
    if (!result.readSms) {
      Alert.alert(
        '需要短信权限',
        '读取取件码需要「短信」权限。请前往系统设置授予后重试。',
        [{ text: '我知道了' }],
      );
      return false;
    }
    return true;
  }, []);

  const scan = useCallback(
    async (silent = false) => {
      setScanning(true);
      try {
        const outcome = await scanRecentSms();
        refresh();
        if (!silent) {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        if (outcome.ok) {
          const count = outcome.inserted.length;
          const message =
            count > 0 ? `扫描完成，新增 ${count} 件待取包裹` : '扫描完成，暂无新的取件码';
          if (silent && count > 0) {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showToast(`收到 ${count} 件新包裹`);
          } else if (!silent) {
            showToast(message);
          }
        } else if (outcome.reason === 'permission') {
          showToast(outcome.message ?? '缺少短信权限');
        } else {
          showToast(outcome.message ?? '扫描失败');
        }
      } catch (error) {
        console.error('[scan] 扫描异常:', error);
        showToast('扫描短信时出现错误');
      } finally {
        setScanning(false);
      }
    },
    [refresh, showToast],
  );

  /** 启动、回前台、修改关键词后的静默补扫；已授权才执行，2 秒内去重 */
  const autoScan = useCallback(async () => {
    const permission = await checkSmsPermissions();
    if (!permission.readSms) {
      return;
    }
    const now = Date.now();
    if (now - lastAutoScanAtRef.current < 2000) {
      return;
    }
    lastAutoScanAtRef.current = now;
    await scan(true);
  }, [scan]);

  const toggleConfirm = useCallback(
    (id: number) => {
      setConfirmingIds((prev) => {
        if (prev.includes(id)) {
          // 撤销：取消倒计时
          const timer = timersRef.current.get(id);
          if (timer) {
            clearTimeout(timer);
            timersRef.current.delete(id);
          }
          return prev.filter((x) => x !== id);
        }
        // 启动倒计时，到期写库移入已取
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          markDone(id);
          setConfirmingIds((cur) => cur.filter((x) => x !== id));
          refresh();
        }, CONFIRM_DURATION_MS);
        timersRef.current.set(id, timer);
        return [...prev, id];
      });
    },
    [refresh],
  );

  const saveNote = useCallback(
    (id: number, note: string) => {
      updateNote(id, note);
      refresh();
      showToast('备注已保存');
    },
    [refresh, showToast],
  );

  const restorePending = useCallback(
    (id: number) => {
      markPending(id);
      refresh();
      showToast('已恢复至待取');
    },
    [refresh, showToast],
  );

  const addPackageManual = useCallback(
    (code: string, location: string, note: string, body = '') => {
      const id = insertPackage({
        smsId: null,
        code,
        location,
        body,
        smsTime: Date.now(),
        note,
      });
      refresh();
      showToast(id !== null ? '已添加取件码' : '该取件码已存在');
    },
    [refresh, showToast],
  );

  const updateConfig = useCallback((next: Partial<MatchConfig>) => {
    setConfig((prev) => {
      const merged: MatchConfig = {
        enabledFormatIds: next.enabledFormatIds ?? prev.enabledFormatIds,
        locationKeywords: next.locationKeywords ?? prev.locationKeywords,
      };
      setSetting(SETTINGS_KEYS.enabledFormats, merged.enabledFormatIds);
      setSetting(SETTINGS_KEYS.locationKeywords, merged.locationKeywords);
      return merged;
    });
  }, []);

  // 初始化：建表 + 加载数据 + 申请权限 + 启动补扫 + 订阅新短信
  useEffect(() => {
    getDatabase();
    setConfig(loadMatchConfig());
    refresh();
    requestSmsPermissions()
      .then((permission) => {
        if (permission.readSms) {
          return autoScan();
        }
        return undefined;
      })
      .catch((e) => console.error('[init] 权限请求失败:', e));
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, [refresh, autoScan]);

  // 回到前台补扫（新短信监听仅在前后台切换时会解绑，避免漏掉后台收到的短信）
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        autoScan().catch((e) => console.error('[appState] 自动扫描失败:', e));
      }
    });
    return () => subscription.remove();
  }, [autoScan]);

  // 关键词变化后立即补扫，让已收到的短信按新关键词重新参与匹配
  useEffect(() => {
    const keywordsKey = config.locationKeywords.join('\u0000');
    if (lastKeywordsRef.current === null) {
      lastKeywordsRef.current = keywordsKey;
      return;
    }
    if (lastKeywordsRef.current !== keywordsKey) {
      lastKeywordsRef.current = keywordsKey;
      autoScan().catch((e) => console.error('[keywords] 自动扫描失败:', e));
    }
  }, [config.locationKeywords, autoScan]);

  // 5G 消息通知订阅：不触发短信广播，必须靠通知监听捕获后补扫
  useEffect(() => {
    return subscribeCapturedNotifications(() => {
      autoScan().catch((e) => console.error('[notification] 自动扫描失败:', e));
    });
  }, [autoScan]);

  // 新短信订阅（config 变化时重订阅）
  useEffect(() => {
    const unsubscribe = subscribeNewSms({
      shouldScan: (body) => passesKeywordFilter(body, config.locationKeywords),
      onScan: () => {
        scan(true).catch((e) => console.error('[listener] 自动扫描失败:', e));
      },
    });
    return unsubscribe;
  }, [config.locationKeywords, scan]);

  const value: AppContextValue = {
    pendingPackages,
    donePackages,
    confirmingIds,
    config,
    scanning,
    toast,
    refresh,
    toggleConfirm,
    saveNote,
    restorePending,
    addPackageManual,
    scan,
    updateConfig,
    ensurePermission,
    showToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
