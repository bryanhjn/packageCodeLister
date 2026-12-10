/**
 * 第三方短信原生库的类型声明（两库均无官方 TS 类型）
 */

declare module 'react-native-get-sms-android' {
  /** list(filter) 的 JSON 过滤参数，参见原生 SmsModule.java */
  export interface SmsListFilter {
    box?: string;
    _id?: number;
    thread_id?: number;
    read?: number;
    address?: string;
    body?: string;
    bodyRegex?: string;
    indexFrom?: number;
    maxCount?: number;
    /** 毫秒时间戳下限 */
    minDate?: number;
    /** 毫秒时间戳上限 */
    maxDate?: number;
    selection?: string;
    sortOrder?: string;
  }

  export interface SmsModule {
    list(
      /** SmsListFilter 的 JSON 序列化字符串 */
      filter: string,
      errorCallback: (error: string) => void,
      successCallback: (count: number, smsListJson: string) => void,
    ): void;
  }

  const Sms: SmsModule;
  export default Sms;
}

declare module 'react-native-android-sms-listener' {
  export interface ReceivedSmsMessage {
    originatingAddress: string | null;
    body: string;
    timestamp: number;
  }

  export interface CancellableSubscription {
    remove(): void;
  }

  const SmsListener: {
    addListener(listener: (message: ReceivedSmsMessage) => void): CancellableSubscription;
  };

  export default SmsListener;
}
