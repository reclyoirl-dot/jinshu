import { create } from 'zustand'
import type { StateStorage } from 'zustand/middleware'

export const useDraftSaveStatus = create<'saved' | 'unavailable' | 'unsaved'>(() => 'saved')

/** 写盘失败时让编辑器保留内存中的原稿，下一次成功写入会保存整份工作区。 */
export const draftStorage: StateStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem(key, value) {
    try {
      localStorage.setItem(key, value)
      useDraftSaveStatus.setState('saved')
    } catch {
      useDraftSaveStatus.setState('unsaved')
    }
  },
  removeItem: (key) => localStorage.removeItem(key),
}
