import { NativeEventEmitter, NativeModules } from 'react-native';
import SmsListener from 'react-native-android-sms-listener';

export interface SmsListenerHandlers {
  /**
   * 预检：短信正文是否可能为取件短信（关键词过滤）。
   * 返回 false 则忽略该条短信，不触发扫描。
   */
  shouldScan: (body: string) => boolean;
  /** 触发重新扫描收件箱（短时间多条短信会合并为一次） */
  onScan: () => void;
}

/**
 * 广播先于短信写入收件箱，延迟等待短信落库后再扫描；
 * 多条短信到达时 debounce 合并，避免重复扫描。
 */
const SCAN_DEBOUNCE_MS = 3000;

/**
 * 订阅新短信广播（需要 RECEIVE_SMS 权限，未授权时收不到事件但不崩溃）。
 * @returns 取消订阅函数
 */
export function subscribeNewSms(handlers: SmsListenerHandlers): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const subscription = SmsListener.addListener((message) => {
    const body = message?.body ?? '';
    if (!handlers.shouldScan(body)) {
      return;
    }
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      handlers.onScan();
    }, SCAN_DEBOUNCE_MS);
  });

  return () => {
    subscription.remove();
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

/**
 * 订阅通知监听服务捕获的新消息（5G 消息不会触发短信广播）。
 * 服务已先落盘再发事件，回调里直接扫描即可读到正文。
 */
export function subscribeCapturedNotifications(onCaptured: () => void): () => void {
  if (!NativeModules.Sms) {
    return () => {};
  }
  const emitter = new NativeEventEmitter(NativeModules.Sms);
  const subscription = emitter.addListener('PickcodeNotificationCaptured', () => onCaptured());
  return () => subscription.remove();
}
