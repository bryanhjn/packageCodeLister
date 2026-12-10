import { useCallback } from 'react';
import { CODE_FORMATS } from '../constants/formats';
import { useApp } from '../store/AppContext';

/**
 * 设置读写 hooks：格式多选 / 关键词管理。
 * 底层通过 AppContext.updateConfig 写库 + 更新全局状态。
 */
export function useSettings() {
  const { config, updateConfig } = useApp();

  const toggleFormat = useCallback(
    (id: string) => {
      const has = config.enabledFormatIds.includes(id);
      const next = has
        ? config.enabledFormatIds.filter((x) => x !== id)
        : [...config.enabledFormatIds, id];
      updateConfig({ enabledFormatIds: next });
    },
    [config.enabledFormatIds, updateConfig],
  );

  const addKeyword = useCallback(
    (keyword: string) => {
      const trimmed = keyword.trim();
      if (!trimmed || config.locationKeywords.includes(trimmed)) {
        return;
      }
      updateConfig({ locationKeywords: [...config.locationKeywords, trimmed] });
    },
    [config.locationKeywords, updateConfig],
  );

  const removeKeyword = useCallback(
    (keyword: string) => {
      updateConfig({
        locationKeywords: config.locationKeywords.filter((k) => k !== keyword),
      });
    },
    [config.locationKeywords, updateConfig],
  );

  /** 校验：至少选中一个格式 */
  const hasEnabledFormat = config.enabledFormatIds.length > 0;

  return {
    config,
    formats: CODE_FORMATS,
    isFormatEnabled: (id: string) => config.enabledFormatIds.includes(id),
    toggleFormat,
    addKeyword,
    removeKeyword,
    hasEnabledFormat,
  };
}
