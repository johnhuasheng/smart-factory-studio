import { useState } from 'react'
import {
  Activity,
  Workflow,
  ScrollText,
  ChartNoAxesCombined,
  Clock3,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCheck,
  Pencil,
  ArrowUp,
  ArrowDown,
  Trash2,
  Radio,
} from 'lucide-react'
import { read, useStore, ui, edit, notice, select } from '../state'
import { compile } from '../core/plc'
import { meta } from '../core/catalog'
import type { Rung, Condition, Action } from '../core/types'
import { IconBtn, Modal, time, nameOf, useT } from './shared'
const ops = ['NO', 'NC', 'RISE', 'FALL', 'GT', 'LT', 'EQ'] as const
const actions = [
  'OUT',
  'SET',
  'RST',
  'TON',
  'TOF',
  'TP',
  'CTU',
  'CTD',
  'CTUD',
  'MOVE',
] as const
export function RungEditor({
  index,
  close,
}: {
  index: number
  close: () => void
}) {
  let t = useT(),
    p = read().project
  let [r, set] = useState<Rung>(() =>
      structuredClone(
        p.program[index] ?? {
          name: t('新逻辑网络', 'New network'),
          when: [{ op: 'NO', a: 'RUN' }],
          then: { op: 'OUT', a: 'M0.0', preset: 1 },
        },
      ),
    ),
    [err, E] = useState('')
  function cond(i: number, c: Partial<Condition>) {
    set({ ...r, when: r.when.map((v, n) => (n === i ? { ...v, ...c } : v)) })
  }
  function act(a: Partial<Action>) {
    set({ ...r, then: { ...r.then, ...a } })
  }
  return (
    <Modal title={t('编辑梯形图网络', 'Edit ladder network')} onClose={close}>
      <div className="formbody">
        <label>
          {t('网络名称', 'Network name')}
          <input
            value={r.name}
            onChange={(e) => set({ ...r, name: e.target.value })}
          />
        </label>
        <div className="formheading">
          {t('串联触点', 'Series contacts')}
          <button
            onClick={() =>
              set({ ...r, when: [...r.when, { op: 'NO', a: 'M0.0' }] })
            }
          >
            <Plus size={14} />
            {t('添加触点', 'Add contact')}
          </button>
        </div>
        {r.when.map((c, i) => (
          <div className="formline" key={i}>
            <select
              value={c.op}
              onChange={(e) =>
                cond(i, { op: e.target.value as Condition['op'] })
              }
            >
              {ops.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <input
              aria-label={'Contact ' + i}
              value={c.a}
              onChange={(e) => cond(i, { a: e.target.value })}
            />
            {['GT', 'LT', 'EQ'].includes(c.op) && (
              <input
                placeholder="Operand"
                value={c.b ?? ''}
                onChange={(e) => cond(i, { b: e.target.value })}
              />
            )}
            <IconBtn
              title={t('删除触点', 'Remove contact')}
              onClick={() =>
                set({ ...r, when: r.when.filter((_, n) => n !== i) })
              }
            >
              <Trash2 />
            </IconBtn>
          </div>
        ))}
        <div className="formheading">{t('输出指令', 'Output instruction')}</div>
        <div className="formline">
          <select
            value={r.then.op}
            onChange={(e) => act({ op: e.target.value as Action['op'] })}
          >
            {actions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <input
            aria-label="Destination"
            value={r.then.a}
            onChange={(e) => act({ a: e.target.value })}
          />
        </div>
        {!['OUT', 'SET', 'RST'].includes(r.then.op) && (
          <label>
            {t('预设值（定时器单位为秒）', 'Preset (seconds for timers)')}
            <input
              type="number"
              value={r.then.preset}
              onChange={(e) => act({ preset: Number(e.target.value) })}
            />
          </label>
        )}
        {r.then.op === 'MOVE' && (
          <label>
            {t('源操作数', 'Source operand')}
            <input
              value={r.then.source ?? ''}
              onChange={(e) => act({ source: e.target.value })}
            />
          </label>
        )}
        {r.then.op.startsWith('CT') && (
          <label>
            {t('复位变量', 'Reset variable')}
            <input
              value={r.then.reset ?? ''}
              onChange={(e) => act({ reset: e.target.value })}
            />
          </label>
        )}
        {r.then.op === 'CTUD' && (
          <label>
            {t('减计数变量', 'Down input')}
            <input
              value={r.then.down ?? ''}
              onChange={(e) => act({ down: e.target.value })}
            />
          </label>
        )}
        {err && <p className="bad">{err}</p>}
        <div className="formactions">
          <button onClick={close}>{t('取消', 'Cancel')}</button>
          <button
            className="orangebtn"
            onClick={() => {
              let errors = compile([r])
              if (errors.length) {
                E(errors.join(' / '))
                return
              }
              edit((p) => {
                if (index >= p.program.length) p.program.push(r)
                else p.program[index] = r
              })
              close()
            }}
          >
            {t('应用网络', 'Apply network')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
export default function Monitor({
  collapsed,
  toggle,
}: {
  collapsed: boolean
  toggle: () => void
}) {
  let t = useT(),
    f = useStore((s) => s.frame),
    p = useStore((s) => s.project),
    en = useStore((s) => s.en),
    panel = useStore((s) => s.panel)
  let [idx, I] = useState(-1),
    [filter, F] = useState('devices')
  let tabs = [
    ['io', t('I/O 监控', 'I/O monitor'), Activity],
    ['ladder', t('梯形图', 'Ladder'), Workflow],
    ['log', t('事件日志', 'Events'), ScrollText],
    ['chart', t('生产趋势', 'Trends'), ChartNoAxesCombined],
    ['timeline', t('时间轴', 'Timeline'), Clock3],
  ] as const
  let io = p.devices
    .filter(
      (d) => meta(d.kind).cat === 2 || ['estop', 'button'].includes(d.kind),
    )
    .map((d) => ({ a: d.input, d, inp: true }))
    .concat(
      p.devices
        .filter(
          (d) =>
            meta(d.kind).cat !== 4 &&
            meta(d.kind).cat !== 2 &&
            !['estop', 'button', 'hmi', 'cabinet'].includes(d.kind),
        )
        .map((d) => ({ a: d.output, d, inp: false })),
    )
    .concat(
      p.devices
        .filter(
          (d) =>
            ![2, 4].includes(meta(d.kind).cat) &&
            !['estop', 'button'].includes(d.kind),
        )
        .map((d) => ({ a: d.input, d, inp: true })),
    )
  return (
    <section className={'monitor ' + (collapsed ? 'folded' : '')}>
      <div className="docktabs">
        {tabs.map(([v, n, Icon]) => (
          <button
            key={v}
            className={v === panel ? 'chosen' : ''}
            onClick={() => {
              ui({ panel: v })
              if (collapsed) toggle()
            }}
          >
            <Icon />
            {n}
          </button>
        ))}
        <div className="spacer" />
        <IconBtn title={t('折叠监控', 'Toggle monitor')} onClick={toggle}>
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </IconBtn>
      </div>
      {!collapsed && (
        <div className="dockbody">
          {panel === 'io' && (
            <>
              <div className="dockcaption">
                <span>
                  <i className="dot green" />
                  {t('信号监视表', 'Signal watch table')}
                </span>
                <select
                  aria-label="Watch group"
                  value={filter}
                  onChange={(e) => F(e.target.value)}
                >
                  <option value="devices">
                    {t('设备信号', 'Device signals')} ({io.length})
                  </option>
                  <option value="variables">
                    {t('全部变量', 'All variables')}
                  </option>
                  <option value="pieces">
                    {t('工件位置', 'Workpiece positions')}
                  </option>
                </select>
              </div>
              <div className="tablescroll">
                {filter === 'devices' ? (
                  <table>
                    <thead>
                      <tr>
                        {[
                          t('地址', 'Address'),
                          t('设备 / 信号', 'Device / signal'),
                          t('类型', 'Type'),
                          t('实时值', 'Value'),
                        ].map((a) => (
                          <th key={a}>{a}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {io.map(({ a, d, inp }) => (
                        <tr key={d.id + '-' + a} onClick={() => select(d.id)}>
                          <td>
                            <code className={inp ? 'addr in' : 'addr'}>
                              {a}
                            </code>
                          </td>
                          <td>
                            {nameOf(d, en)} <small>{d.id}</small>
                          </td>
                          <td>
                            {inp
                              ? t('数字输入', 'Input')
                              : t('数字输出', 'Output')}
                          </td>
                          <td>
                            <span
                              className={f.signals[a] ? 'onchip' : 'offchip'}
                            >
                              <i className="dot" />
                              {f.signals[a] ? 'TRUE' : 'FALSE'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table>
                    <tbody>
                      {filter === 'variables'
                        ? Object.entries(f.signals).map(([k, v]) => (
                            <tr key={k}>
                              <td>{k}</td>
                              <td>{Number(v.toFixed(4))}</td>
                            </tr>
                          ))
                        : f.parts.map((v) => (
                            <tr key={v.id}>
                              <td>#{v.id}</td>
                              <td>
                                {v.pos
                                  .map((n, i) => 'XYZ'[i] + ' ' + n.toFixed(2))
                                  .join('　 ')}{' '}
                                m
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                )}
                {filter === 'variables' && !f.scans && (
                  <div className="empty">
                    {t(
                      '运行或单步以采样 PLC 变量',
                      'Run or step to sample variables',
                    )}
                  </div>
                )}
              </div>
            </>
          )}
          {panel === 'ladder' && (
            <>
              <div className="dockcaption">
                <span>
                  <Radio size={13} />
                  {p.program.length} {t('个网络', 'networks')}
                </span>
                <div>
                  <button
                    onClick={() => {
                      let errors = compile(p.program)
                      notice(
                        errors.length
                          ? errors.join(' / ')
                          : t('编译通过', 'Compilation passed'),
                      )
                    }}
                  >
                    <CheckCheck />
                    {t('编译', 'Compile')}
                  </button>
                  <button onClick={() => I(p.program.length)}>
                    <Plus />
                    {t('网络', 'Network')}
                  </button>
                </div>
              </div>
              <div className="rungs">
                {p.program.map((r, i) => (
                  <div
                    className={'rung ' + (f.powered[i] ? 'powered' : '')}
                    key={i}
                  >
                    <small>{String(i + 1).padStart(2, '0')}</small>
                    <button
                      className="ladwire"
                      onClick={() => I(i)}
                      title={r.name}
                    >
                      {r.when.map((c, j) => (
                        <span key={j}>
                          <em>{c.a}</em>
                          {c.op === 'NO' ? '┤ ├' : c.op === 'NC' ? '┤/├' : c.op}
                        </span>
                      ))}
                      <b />
                      <span>
                        <em>{r.then.a}</em>
                        {r.then.op === 'OUT' ? '(　)' : r.then.op}
                      </span>
                    </button>
                    <IconBtn
                      title={t('编辑网络', 'Edit rung')}
                      onClick={() => I(i)}
                    >
                      <Pencil />
                    </IconBtn>
                    <IconBtn
                      title={t('上移', 'Move up')}
                      disabled={i === 0}
                      onClick={() =>
                        edit((p) => {
                          ;[p.program[i - 1], p.program[i]] = [
                            p.program[i],
                            p.program[i - 1],
                          ]
                        })
                      }
                    >
                      <ArrowUp />
                    </IconBtn>
                    <IconBtn
                      title={t('下移', 'Move down')}
                      disabled={i === p.program.length - 1}
                      onClick={() =>
                        edit((p) => {
                          ;[p.program[i + 1], p.program[i]] = [
                            p.program[i],
                            p.program[i + 1],
                          ]
                        })
                      }
                    >
                      <ArrowDown />
                    </IconBtn>
                    <IconBtn
                      title={t('删除网络', 'Delete rung')}
                      onClick={() =>
                        edit((p) => {
                          p.program.splice(i, 1)
                        })
                      }
                    >
                      <Trash2 />
                    </IconBtn>
                  </div>
                ))}
              </div>
            </>
          )}
          {(panel === 'log' || panel === 'timeline') && (
            <div className="logs">
              {(panel === 'timeline' ? [...f.events].reverse() : f.events).map(
                (e, i) => (
                  <div key={i}>
                    <code>{time(e.time)}</code>
                    <i
                      className={
                        'dot ' + (e.severity === 'alarm' ? 'bad' : 'green')
                      }
                    />
                    <span>{e.message}</span>
                  </div>
                ),
              )}
            </div>
          )}
          {panel === 'chart' && (
            <div className="charts">
              {[
                [t('产量（件 / 秒）', 'Output (parts/s)'), f.history],
                [t('生产节拍（秒）', 'Cycle time (s)'), f.cycles],
              ].map(([n, vals]) => (
                <div key={String(n)}>
                  <b>{n as string}</b>
                  <Chart values={vals as number[]} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {idx >= 0 && <RungEditor index={idx} close={() => I(-1)} />}
    </section>
  )
}
function Chart({ values }: { values: number[] }) {
  let t = useT()
  if (values.length < 2)
    return (
      <div className="empty">{t('等待仿真样本', 'Waiting for samples')}</div>
    )
  let max = Math.max(...values, 1)
  return (
    <svg
      className="chartsvg"
      viewBox="0 0 260 80"
      preserveAspectRatio="none"
      aria-label="Simulation samples"
    >
      <path d="M0 15H260M0 40H260M0 65H260" stroke="var(--line)" fill="none" />
      <polyline
        points={values
          .map(
            (v, i) =>
              (i * 260) / (values.length - 1) + ',' + (72 - (v / max) * 61),
          )
          .join(' ')}
        fill="none"
        stroke="var(--orange)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
