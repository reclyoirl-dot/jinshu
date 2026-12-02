import { afterEach, expect, it, vi } from 'vitest'
import { useStudio } from '../src/store'
import { useDraftSaveStatus } from '../src/store/draftStorage'

afterEach(() => vi.restoreAllMocks())

it('写盘失败仍可编辑，下次成功时保存内存中最新的原稿', () => {
  useStudio.getState().newDoc('旧稿')
  const id = useStudio.getState().currentId
  const stored = localStorage.getItem('jinshu')
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('磁盘已满', 'QuotaExceededError')
  })
  useStudio.getState().setContent('第一处修改')
  useStudio.getState().setContent('第二处修改')
  expect(useDraftSaveStatus.getState()).toBe('unsaved')
  expect(useStudio.getState().docs.find(d => d.id === id)?.content).toBe('第二处修改')
  expect(localStorage.getItem('jinshu')).toBe(stored)
  writes.mockRestore()
  useStudio.getState().setContent('第二处修改，再次保存')
  expect(useDraftSaveStatus.getState()).toBe('saved')
  expect(localStorage.getItem('jinshu')).toContain('第二处修改，再次保存')
})
