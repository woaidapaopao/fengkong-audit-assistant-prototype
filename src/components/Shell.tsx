import { useEffect, useRef, useState, type ReactNode } from 'react'
import { member, projectById } from '../facts'
import type { Route } from '../router'
import { go } from '../router'
import { askSample, dismissToast, setExportFormat, switchProject, useApp } from '../store'

const NAV: { id: Route['name']; label: string; href: string }[] = [
  { id: 'home', label: '项目首页', href: '/home' },
  { id: 'assistant', label: '专项助手', href: '/assistant' },
  { id: 'inbox', label: '待处理', href: '/inbox' },
  { id: 'outputs', label: '产出', href: '/outputs' },
  { id: 'definitions', label: '认证口径', href: '/definitions' },
  { id: 'knowledge', label: '项目知识', href: '/knowledge' },
  { id: 'automations', label: '自动化', href: '/automations' },
  { id: 'guide', label: '演示导览', href: '/guide' },
]

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const state = useApp()
  const project = projectById(state.projectId)
  const me = member(state.meId)
  const pending = state.inbox.filter((item) => item.projectId === project.id && item.status === 'pending' && item.assigneeId === state.meId).length
  const fullBleed = route.name === 'assistant' || route.name === 'inbox' || route.name === 'outputs' || route.name === 'definitions'
  return (
    <div className="app">
      <aside className="rail">
        <div className="brand">
          <span className="mark">取</span>
          <div>
            <strong>风控审计取数助手</strong>
            <em>按项目配备助手，正式数字走认证口径</em>
          </div>
        </div>
        <ProjectSwitcher />
        <nav className="rail-nav" aria-label="项目导航">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={route.name === item.id ? 'nav-btn active' : 'nav-btn'}
              data-testid={`nav-${item.id}`}
              onClick={() => go(item.href)}
            >
              <span>{item.label}</span>
              {item.id === 'inbox' && pending > 0 ? <em className="nav-count">{pending}</em> : null}
            </button>
          ))}
        </nav>
        <UserBox />
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <span className="pill info">示例·大型制造企业审计</span>
            <strong>{project.name}</strong>
            <span className="code">{project.code}</span>
          </div>
          <p>
            以{me.name}的权限取数 · 不使用其他成员的账号
          </p>
        </header>
        {fullBleed ? children : <div className="workspace-scroll">{children}</div>}
      </div>
      <div className="toasts" aria-live="polite">
        {state.toasts.map((item) => (
          <div className="toast" key={item.id}>
            <p>{item.text}</p>
            <div>
              {item.href ? (
                <button type="button" onClick={() => go(item.href ?? '/home')}>
                  {item.hrefLabel ?? '打开'}
                </button>
              ) : null}
              <button type="button" onClick={() => dismissToast(item.id)} aria-label="关闭提示">
                关闭
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ProjectSwitcher() {
  const state = useApp()
  const project = projectById(state.projectId)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    return () => window.removeEventListener('mousedown', onPointer)
  }, [open])
  return (
    <div className="switcher" ref={ref}>
      <button type="button" className="switcher-btn" data-testid="project-switch" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>
          <strong>{project.name}</strong>
          <em>{project.scope.join('、')}</em>
        </span>
        <i>切换</i>
      </button>
      {open ? (
        <div className="switcher-menu" role="menu">
          {['p-material', 'p-asset'].map((id) => {
            const item = projectById(id)
            return (
              <button
                key={id}
                type="button"
                role="menuitem"
                data-testid={`project-option-${id}`}
                className={id === state.projectId ? 'active' : ''}
                onClick={() => {
                  setOpen(false)
                  switchProject(id)
                }}
              >
                <strong>{item.name}</strong>
                <em>{item.focus}</em>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function UserBox() {
  const state = useApp()
  const me = member(state.meId)
  const [open, setOpen] = useState(false)
  return (
    <div className="rail-user">
      <button type="button" className="user-btn" onClick={() => setOpen((value) => !value)}>
        <span className="avatar">{me.name.slice(0, 1)}</span>
        <span>
          <strong>{me.name}</strong>
          <em>
            {me.role} · 当前登录
          </em>
        </span>
      </button>
      {open ? (
        <div className="user-pop">
          <p>个人偏好只影响导出和提问入口，不改变口径，也不跟着项目走。</p>
          <div className="segment" role="group" aria-label="导出格式">
            {(['Excel', 'CSV'] as const).map((format) => (
              <button key={format} type="button" className={state.exportFormat === format ? 'on' : ''} onClick={() => setExportFormat(format)}>
                {format}
              </button>
            ))}
          </div>
          <p className="hint">习惯问题</p>
          <button type="button" className="text-link" onClick={() => askSample('official', '按正式口径，2026年2月的材料净耗用是多少？退料和料头要扣掉。')}>
            2月材料净耗用
          </button>
          <button type="button" className="text-link" onClick={() => askSample('official', '耗用偏差超过 8% 的物料有哪些？')}>
            耗用偏差超过 8% 的物料
          </button>
        </div>
      ) : null}
    </div>
  )
}
