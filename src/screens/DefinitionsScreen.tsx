import { DEFINITIONS, MAT, definitionById } from '../facts'
import { yuan } from '../format'
import { go, useRoute } from '../router'

export function DefinitionsScreen() {
  const route = useRoute()
  const definitionId = route.name === 'definitions' ? route.definitionId : undefined
  const selected = definitionById(definitionId ?? 'd-net') ?? DEFINITIONS[0]
  return (
    <div className="split">
      <aside className="list-pane">
        <div className="pane-head">
          <h2>认证口径</h2>
        </div>
        <p className="pane-note">公司发布的业务对象。项目可以决定用不用，不能改公式。</p>
        <div className="list-scroll">
          {DEFINITIONS.map((item) => (
            <button key={item.id} type="button" className={item.id === selected.id ? 'list-item active' : 'list-item'} onClick={() => go(`/definitions/${item.id}`)}>
              <span className="list-item-top">
                <em>{item.version}</em>
                <time>{item.objectName}</time>
              </span>
              <strong>{item.name}</strong>
              <span>{item.objectName}</span>
            </button>
          ))}
        </div>
      </aside>
      <section className="detail-pane">
        <article className="detail">
          <p className="kicker">认证口径 · {selected.version}</p>
          <h1>{selected.name}</h1>
          <p className="lede">{selected.plain}</p>
          <dl className="kv">
            <div>
              <dt>业务对象</dt>
              <dd>{selected.objectName}</dd>
            </div>
            <div>
              <dt>版本</dt>
              <dd>{selected.version}</dd>
            </div>
            <div>
              <dt>负责人</dt>
              <dd>{selected.owner}</dd>
            </div>
            <div>
              <dt>时间字段</dt>
              <dd>{selected.timeField}</dd>
            </div>
          </dl>
          <h2>公式</h2>
          <p className="formula">{selected.formula}</p>
          <div className="two">
            <div>
              <h3>计入</h3>
              <ul>
                {selected.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>不计入</h3>
              <ul>
                {selected.excludes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          {selected.id === 'd-net' ? <Contrast /> : null}
        </article>
      </section>
    </div>
  )
}

function Contrast() {
  return (
    <section className="compare-wrap" data-testid="definition-contrast">
      <h2>同一个月，两种算法</h2>
      <p>这是本专项里最容易看错的地方。只加总领料出库，会把后来退回的料和合格料头也算成耗用。</p>
      <div className="compare">
        <article>
          <p className="kicker bad">探索算法 · 非正式</p>
          <h3>领料出库加总</h3>
          <p className="figure">
            {yuan(MAT.issue)}
            <span>元</span>
          </p>
          <p>领料出库直接相加。退料 {yuan(MAT.ret)} 元和合格料头 {yuan(MAT.scrap)} 元还在里面。</p>
        </article>
        <article className="good">
          <p className="kicker">认证口径 · 可写入汇报</p>
          <h3>材料净耗用</h3>
          <p className="figure">
            {yuan(MAT.net)}
            <span>元</span>
          </p>
          <p>
            减去生产退料 {yuan(MAT.ret)}，再减去合格料头回收 {yuan(MAT.scrap)}。
          </p>
        </article>
      </div>
      <p className="gap">差额 {yuan(MAT.gap)} 元，全部是退料加料头。正式汇报用右边。</p>
    </section>
  )
}
