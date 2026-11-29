import { useEffect, useState } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'assistant'; assistantId?: string; conversationId?: string; messageId?: string }
  | { name: 'inbox'; itemId?: string }
  | { name: 'outputs'; fileId?: string }
  | { name: 'definitions'; definitionId?: string }
  | { name: 'knowledge' }
  | { name: 'automations' }
  | { name: 'guide' }

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/home'
  const parts = path.split('/').filter(Boolean)
  const head = parts[0]
  const id = parts[1] ? decodeURIComponent(parts[1]) : undefined
  switch (head) {
    case 'assistant':
    case 'chat':
      return {
        name: 'assistant',
        assistantId: id,
        conversationId: parts[2] ? decodeURIComponent(parts[2]) : undefined,
        messageId: parts[3] ? decodeURIComponent(parts[3]) : undefined,
      }
    case 'inbox':
      return { name: 'inbox', itemId: id }
    case 'outputs':
    case 'files':
      return { name: 'outputs', fileId: id }
    case 'definitions':
      return { name: 'definitions', definitionId: id }
    case 'knowledge':
      return { name: 'knowledge' }
    case 'automations':
      return { name: 'automations' }
    case 'guide':
      return { name: 'guide' }
    default:
      return { name: 'home' }
  }
}

export function go(path: string): void {
  const next = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = next
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash || '#/home')
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/home')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return parseHash(hash)
}
