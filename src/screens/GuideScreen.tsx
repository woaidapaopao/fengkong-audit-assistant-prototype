import { go } from '../router'
import { askSample, resetDemo } from '../store'

const STEPS: {
  id: string
  title: string
  body: string
  action: string
  run: () => void
  alt?: string
  altRun?: () => void
}[] = [
  {
    id: '1',
    title: '先看项目首页',
    body: '先看「本项目的助手」。材料净耗用、异常耗用筛查、底稿整理是三个助手，不是一个聊天窗。',
    action: '打开项目首页',
    run: () => go('/home'),
  },
  {
    id: '2',
    title: '先看有哪几个助手',
    body: '专项助手页是助手列表。点进「材料净耗用助手」，左边是由它发起的会话，中间是这次会话或它的自我介绍。会话标题写着「由材料净耗用助手发起」。',
    action: '打开助手列表',
    run: () => go('/assistant'),
    alt: '进入材料净耗用助手',
    altRun: () => go('/assistant/bot-net'),
  },
  {
    id: '3',
    title: '用正式口径核对材料净耗用',
    body: '正式结果是 8,652,300 元。页面写明领料、退料、料头怎么扣，用了哪一层依据，回答下面有这次产出。',
    action: '打开正式结果',
    run: () => go('/assistant/bot-net/c-official'),
    alt: '再核对一次，看它发起会话',
    altRun: () => askSample('official', '按正式口径，2026年2月的材料净耗用是多少？退料和料头要扣掉。'),
  },
  {
    id: '4',
    title: '同一件事，走探索取数',
    body: '领料出库直接加总是 10,180,000 元，没扣退料和料头。页面标成非正式，不能写入报告或底稿，也不会变成共识。',
    action: '打开探索结果',
    run: () => go('/assistant/bot-net/c-explore'),
  },
  {
    id: '5',
    title: '会话接近上限，结束并交接',
    body: '点「结束并新开会话」。仍是材料净耗用助手再发起一次调用，只带认证口径、项目信息和已确认共识，不带 10,180,000。',
    action: '打开这条会话',
    run: () => go('/assistant/bot-net/c-near'),
  },
  {
    id: '6',
    title: '处理周衡的共识提议',
    body: '在待处理里确认或驳回「异常耗用工单的判定」。再到项目知识，看提议人、确认人和状态。',
    action: '打开这条待处理',
    run: () => go('/inbox/i-risk'),
  },
  {
    id: '7',
    title: '人没守着，任务也会跑完',
    body: '今早的清单由底稿整理助手在无人值守时发起会话跑完。到自动化里点「现在跑一次」，能看见它正在发起一次会话。',
    action: '打开今早的结果',
    run: () => go('/inbox/i-job'),
    alt: '去自动化再跑一次',
    altRun: () => go('/automations'),
  },
  {
    id: '8',
    title: '用问题找回产出',
    body: '打开「产出」。可以用「全部助手」筛出材料净耗用助手和异常耗用筛查助手。检索「铝合金壳体」能找到异常耗用筛查助手那次会话的表。',
    action: '打开产出并准备检索',
    run: () => go('/outputs'),
  },
  {
    id: '9',
    title: '从表跳回已结束的会话',
    body: '打开铝合金壳体那份产出，点「查看当时的提问和依据」，回到异常耗用筛查助手已经结束的会话。点「从这份产出继续问」，由同一个助手再发起一次新会话。',
    action: '打开这份产出',
    run: () => go('/outputs/f-shell'),
  },
]

export function GuideScreen() {
  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <p className="kicker">演示导览</p>
          <h1>按这个顺序点</h1>
          <p className="lede">示例项目是「2026年Q1华南整机工厂材料耗用专项」，示例·大型制造企业审计。刷新页面或点「恢复示例数据」会回到最初状态。</p>
        </div>
        <button className="btn" type="button" onClick={() => resetDemo()}>
          恢复示例数据
        </button>
      </header>
      <ol className="guide">
        {STEPS.map((step) => (
          <li key={step.id}>
            <span>{step.id}</span>
            <div>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
              <div className="row-actions">
                <button className="btn primary" type="button" data-testid={`guide-${step.id}`} onClick={step.run}>
                  {step.action}
                </button>
                {step.alt && step.altRun ? (
                  <button className="btn" type="button" data-testid={`guide-${step.id}-alt`} onClick={step.altRun}>
                    {step.alt}
                  </button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <section className="card">
        <h2>顺带看：另一个项目有自己的助手</h2>
        <p>左上角换成「华北冲压车间固定资产盘点抽检 · 3月」。那里有盘点底稿助手和盘亏差异助手，待处理、产出和共识是另一套，不会出现华南 2 月的材料数字。</p>
        <button className="btn" type="button" onClick={() => go('/home')}>
          回到当前项目首页
        </button>
      </section>
      <section className="card">
        <h2>口径对照</h2>
        <p>认证口径「材料净耗用」旁边，并排列着没扣退料和料头的领料加总。差额 1,527,700 元。</p>
        <button className="btn" type="button" onClick={() => go('/definitions/d-net')}>
          打开口径对照
        </button>
      </section>
    </div>
  )
}
