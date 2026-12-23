import { ref } from 'vue'

export type TabId = 'draft' | 'summon' | 'codex' | 'ledger' | 'session'

const tab = ref<TabId>('draft')

export function useNav() {
  return {
    tab,
    go(next: TabId) {
      tab.value = next
      scrollTo({ top: 0 })
    },
  }
}
