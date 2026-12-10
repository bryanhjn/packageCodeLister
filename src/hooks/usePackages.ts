import { useMemo } from 'react';
import type { PackageRecord } from '../db/packageRepo';

/** 同一地点下的取件码组 */
export interface LocationGroup {
  location: string;
  items: PackageRecord[];
}

/**
 * 按 location 聚合待取包裹。
 * 依赖 getPendingPackages 已按 location ASC、sms_time ASC 排序，
 * 这里仅做连续折叠分组（O(n)），保持原始顺序。
 */
export function useLocationGroups(pending: PackageRecord[]): LocationGroup[] {
  return useMemo(() => {
    const groups: LocationGroup[] = [];
    for (const pkg of pending) {
      const last = groups[groups.length - 1];
      if (last && last.location === pkg.location) {
        last.items.push(pkg);
      } else {
        groups.push({ location: pkg.location, items: [pkg] });
      }
    }
    return groups;
  }, [pending]);
}
