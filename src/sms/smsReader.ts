import { PermissionsAndroid, Platform } from 'react-native';
import Sms from 'react-native-get-sms-android';

/** 读取出的短信（应用层精简结构） */
export interface SmsMessage {
  /** 短信在收件箱的原生 _id，去重键 */
  id: string;
  body: string;
  address: string;
  /** 送达时间（毫秒时间戳） */
  date: number;
}

export interface SmsPermissionState {
  readSms: boolean;
  receiveSms: boolean;
}

/** 查询短信权限（不弹窗） */
export async function checkSmsPermissions(): Promise<SmsPermissionState> {
  if (Platform.OS !== 'android') {
    return { readSms: false, receiveSms: false };
  }
  const [readSms, receiveSms] = await Promise.all([
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS),
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS),
  ]);
  return { readSms, receiveSms };
}

/** 请求短信权限（弹窗）。READ_SMS 为核心，RECEIVE_SMS 仅为实时监听增强 */
export async function requestSmsPermissions(): Promise<SmsPermissionState> {
  if (Platform.OS !== 'android') {
    return { readSms: false, receiveSms: false };
  }
  const current = await checkSmsPermissions();
  if (current.readSms && current.receiveSms) {
    return current;
  }
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);
  return {
    readSms: result[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED,
    receiveSms:
      result[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED,
  };
}

type SmsHasNotificationAccess = (success: (granted: boolean) => void) => void;
type SmsOpenNotificationAccess = () => void;
type SmsGetCapturedNotifications = (
  success: (count: number, smsListJson: string) => void,
) => void;

/** 是否已获得「通知使用权」：5G 消息只出现在通知栏，必须靠它读取 */
export function checkNotificationAccess(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(false);
  }
  const nativeModule = Sms as unknown as { hasNotificationAccess?: SmsHasNotificationAccess };
  const hasNotificationAccess = nativeModule.hasNotificationAccess;
  if (typeof hasNotificationAccess !== 'function') {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    try {
      hasNotificationAccess((granted) => resolve(Boolean(granted)));
    } catch (error) {
      console.warn('[smsReader] 查询通知使用权失败:', error);
      resolve(false);
    }
  });
}

/** 跳转系统「通知使用权」授权页 */
export function openNotificationAccessSettings(): void {
  const nativeModule = Sms as unknown as {
    openNotificationAccessSettings?: SmsOpenNotificationAccess;
  };
  nativeModule.openNotificationAccessSettings?.();
}

/**
 * 读取通知监听服务捕获的近 N 天短信/5G 消息通知。
 * 未授权、非 Android 或读取失败时返回空数组，不影响标准短信扫描。
 */
export function fetchCapturedNotifications(days = 3): Promise<SmsMessage[]> {
  const nativeModule = Sms as unknown as {
    getCapturedNotifications?: SmsGetCapturedNotifications;
  };
  const getCapturedNotifications = nativeModule.getCapturedNotifications;
  if (Platform.OS !== 'android' || typeof getCapturedNotifications !== 'function') {
    return Promise.resolve([]);
  }
  return new Promise<SmsMessage[]>((resolve) => {
    try {
      getCapturedNotifications((_count, smsListJson) => {
        try {
          const minDate = Date.now() - days * 24 * 60 * 60 * 1000;
          const rows = JSON.parse(smsListJson) as Array<Record<string, unknown>>;
          const messages: SmsMessage[] = [];
          for (const row of rows) {
            const title = typeof row.title === 'string' ? row.title.trim() : '';
            const text = typeof row.text === 'string' ? row.text.trim() : '';
            if (!text) {
              continue;
            }
            const time = Number(row.time) || 0;
            if (time < minDate) {
              continue;
            }
            const body = title && !text.includes(title) ? `${title}\n${text}` : text;
            const key = typeof row.key === 'string' ? row.key : `${time}`;
            messages.push({
              id: `notification:${key}`,
              body,
              address: typeof row.package === 'string' ? row.package : '',
              date: time,
            });
          }
          resolve(messages);
        } catch (error) {
          console.warn('[smsReader] 解析通知短信失败:', error);
          resolve([]);
        }
      });
    } catch (error) {
      console.warn('[smsReader] 读取通知短信失败:', error);
      resolve([]);
    }
  });
}

/**
 * 读取近 N 天收件箱短信。
 * 原生层按 minDate 过滤 + date DESC 排序 + maxCount 截断，控制回传数据量。
 */
export function fetchRecentSms(days = 3, maxCount = 800): Promise<SmsMessage[]> {
  return new Promise<SmsMessage[]>((resolve, reject) => {
    const minDate = Date.now() - days * 24 * 60 * 60 * 1000;
    Sms.list(
      JSON.stringify({ box: 'inbox', minDate, maxCount, sortOrder: 'date DESC' }),
      (error) => reject(new Error(`读取短信失败: ${error}`)),
      (_count, smsListJson) => {
        try {
          const rows = JSON.parse(smsListJson) as Array<Record<string, unknown>>;
          const messages: SmsMessage[] = [];
          for (const row of rows) {
            const body = typeof row.body === 'string' ? row.body : '';
            if (!body) {
              continue;
            }
            messages.push({
              id: String(row._id ?? ''),
              body,
              address: typeof row.address === 'string' ? row.address : '',
              date: typeof row.date === 'number' ? row.date : Number(row.date) || Date.now(),
            });
          }
          resolve(messages);
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      },
    );
  });
}
