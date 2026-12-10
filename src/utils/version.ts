import Constants from 'expo-constants';
import appConfig from '../../app.json';

type AppConfig = { expo?: { version?: string } };

/**
 * 应用版本号（单一来源：app.json 的 expo.version）。
 *
 * 直接读 app.json 文件，保证 dev/release 与设置弹窗一致显示，
 * 不依赖 native prebuild 注入的 Constants（避免改版本号需重新 prebuild）。
 * Constants 仅作 app.json 读取异常时的兜底。
 */
export function appVersion(): string {
  const fromJson = (appConfig as AppConfig).expo?.version;
  if (fromJson && typeof fromJson === 'string') {
    return fromJson;
  }
  const fromConfig = Constants.expoConfig?.version;
  if (fromConfig && typeof fromConfig === 'string') {
    return fromConfig;
  }
  return '1.0.0';
}
