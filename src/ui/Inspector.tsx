import { useState } from 'react'
import {
  SlidersHorizontal,
  PanelRightClose,
  ChevronDown,
  Move3d,
  Settings2,
  Activity,
  Box,
  LockKeyhole,
  LockKeyholeOpen,
  Radio,
  PlugZap,
  SquareArrowOutUpRight,
} from 'lucide-react'
import { useStore, change, input, ui, control } from '../state'
import { meta, catEn, categories } from '../core/catalog'
import { ik } from '../core/arm'
import { IconBtn, Numeric, nameOf, useT } from './shared'
import type { V3 } from '../core/types'
export function Group({
  name,
  icon,
  children,
}: {
  name: string
  icon: React.ReactNode
  children: React.ReactNode
}) {
  let [open, set] = useState(true)
  return (
    <section className="propgroup">
      <button className="grouphead" onClick={() => set(!open)}>
        {icon}
        <b>{name}</b>
        <ChevronDown style={{ transform: open ? '' : 'rotate(-90deg)' }} />
      </button>
      {open && <div className="groupbody">{children}</div>}
    </section>
  )
}
export default function Inspector({ collapse }: { collapse: () => void }) {
  let t = useT(),
    en = useStore((s) => s.en),
    p = useStore((s) => s.project),
    sel = useStore((s) => s.sel),
    f = useStore((s) => s.frame),
    run = useStore((s) => s.run)
  let [tab, T] = useState(0)
  let d = p.devices.find((d) => d.id === sel[0])
  return (
    <aside className="inspector side">
      <div className="panelhead">
        <SlidersHorizontal size={16} />
        <b>{t('属性检查器', 'Inspector')}</b>
        <IconBtn title={t('折叠属性', 'Collapse inspector')} onClick={collapse}>
          <PanelRightClose />
        </IconBtn>
      </div>
      {d ? (
        <>
          <div className="devhead">
            <div className="devicon">
              <Box />
            </div>
            <div>
              <b>{nameOf(d, en)}</b>
              <small>
                {d.id} <i />{' '}
                {en ? catEn[meta(d.kind).cat] : categories[meta(d.kind).cat]}
              </small>
            </div>
            <IconBtn
              active={d.locked}
              title={t('锁定设备', 'Lock device')}
              onClick={() => change(d.id, { locked: !d.locked })}
            >
              {d.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
            </IconBtn>
          </div>
          <div className="ins-tabs">
            <button className={tab === 0 ? 'chosen' : ''} onClick={() => T(0)}>
              {t('属性', 'Properties')}
            </button>
            <button className={tab === 1 ? 'chosen' : ''} onClick={() => T(1)}>
              {t('I/O 映射', 'I/O mapping')}
            </button>
          </div>
          <div className="inspectscroll" key={d.id}>
            {tab === 0 ? (
              <>
                <Group name={t('空间变换', 'Transform')} icon={<Move3d />}>
                  {(['pos', 'yaw', 'scale'] as const).map((key, i) => (
                    <div className="transformrow" key={key}>
                      <div className="paramlabel">
                        {
                          [
                            t('位置', 'Position'),
                            t('旋转', 'Rotation'),
                            t('缩放', 'Scale'),
                          ][i]
                        }
                        <small>{['m', '°', '×'][i]}</small>
                      </div>
                      <div className="xyz">
                        {[0, 1, 2].map((j) => (
                          <label key={j}>
                            <span className={'axis' + j}>{'XYZ'[j]}</span>
                            <Numeric
                              label={key + ' ' + 'XYZ'[j]}
                              disabled={d.locked || (key === 'yaw' && j !== 1)}
                              min={key === 'scale' ? 0.1 : -999}
                              value={
                                key === 'yaw'
                                  ? j === 1
                                    ? d.yaw
                                    : 0
                                  : d[key][j]
                              }
                              onChange={(v) => {
                                if (key === 'yaw') change(d.id, { yaw: v })
                                else {
                                  let a = [...d[key]] as V3
                                  a[j] = v
                                  change(d.id, { [key]: a })
                                }
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </Group>
                <Group
                  name={t('设备参数', 'Device parameters')}
                  icon={<Settings2 />}
                >
                  <label className="field">
                    {t('设备名称', 'Name')}
                    <input
                      aria-label="Device name"
                      key={d.name}
                      defaultValue={nameOf(d, en)}
                      disabled={d.locked}
                      onBlur={(e) => {
                        if (
                          e.target.value.trim() &&
                          e.target.value !== nameOf(d, en)
                        )
                          change(d.id, { name: e.target.value.trim() })
                      }}
                    />
                  </label>
                  {(meta(d.kind).cat === 0
                    ? [
                        ['speed', t('输送速度', 'Belt speed'), 'm/s'],
                        ['length', t('设备长度', 'Length'), 'm'],
                      ]
                    : [
                        ['cycle', t('动作周期', 'Cycle time'), 's'],
                        ['range', t('作用范围', 'Reach'), 'm'],
                      ]
                  ).map(([k, label, unit]) => (
                    <label className="field" key={k}>
                      {label}
                      <span className="unitinput">
                        <Numeric
                          disabled={d.locked}
                          label={label}
                          value={
                            k === 'length'
                              ? meta(d.kind).length * d.scale[0]
                              : d[k as 'speed' | 'cycle' | 'range']
                          }
                          min={0.05}
                          max={k === 'speed' ? 8 : 64}
                          onChange={(v) =>
                            change(
                              d.id,
                              k === 'length'
                                ? {
                                    scale: [
                                      v / meta(d.kind).length,
                                      d.scale[1],
                                      d.scale[2],
                                    ],
                                  }
                                : { [k]: v },
                            )
                          }
                        />
                        <small>{unit}</small>
                      </span>
                    </label>
                  ))}
                  {d.kind === 'source' && (
                    <label className="field">
                      {t('物料类型', 'Material')}
                      <select
                        aria-label="Feeder material"
                        disabled={d.locked}
                        value={d.materialKind ?? 'box'}
                        onChange={(e) =>
                          change(d.id, { materialKind: e.target.value })
                        }
                      >
                        {['box', 'metal', 'drum', 'item', 'pallet'].map((k) => (
                          <option value={k} key={k}>
                            {en ? meta(k).en : meta(k).name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {meta(d.kind).cat === 4 && (
                    <label className="field">
                      {t('标记颜色', 'Marking color')}
                      <select
                        aria-label="Material color"
                        disabled={d.locked}
                        value={d.colorCode ?? 0}
                        onChange={(e) =>
                          change(d.id, { colorCode: +e.target.value })
                        }
                      >
                        {['橙', '绿', '蓝'].map((v, i) => (
                          <option value={i} key={v}>
                            {t(v, ['Orange', 'Green', 'Blue'][i])}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {d.kind === 'robot' && (
                    <>
                      <div className="paramlabel">
                        {t('关节角度', 'Joint angles')} °
                      </div>
                      <div className="joints">
                        {d.joints.map((v, i) => (
                          <label key={i}>
                            J{i + 1}
                            <Numeric
                              label={'J' + (i + 1)}
                              value={v}
                              onChange={(n) => {
                                let a = [...d.joints]
                                a[i] = n
                                change(d.id, { joints: a })
                              }}
                            />
                          </label>
                        ))}
                      </div>
                      <div className="paramlabel">
                        {t('放置目标', 'Place target')} m
                      </div>
                      <div className="xyz">
                        {d.target.map((v, i) => (
                          <label key={i}>
                            {'XYZ'[i]}
                            <Numeric
                              label={'Target ' + 'XYZ'[i]}
                              value={v}
                              onChange={(n) => {
                                let a = [...d.target] as V3
                                a[i] = n
                                change(d.id, { target: a, joints: ik(a) })
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                </Group>
              </>
            ) : (
              <Group
                name={t('虚拟 PLC 映射', 'Virtual PLC mapping')}
                icon={<PlugZap />}
              >
                {(['input', 'output'] as const).map((k) => (
                  <label className="field" key={k}>
                    {k === 'input'
                      ? t('输入地址', 'Input')
                      : t('输出地址', 'Output')}
                    <input
                      key={d[k]}
                      aria-label={k}
                      defaultValue={d[k]}
                      onBlur={(e) => {
                        let v = e.target.value.toUpperCase()
                        if (
                          new RegExp(
                            '^' +
                              (k === 'input' ? 'I' : 'Q') +
                              '[0-9]+[.][0-7]$',
                          ).test(v) &&
                          v !== d[k]
                        )
                          change(d.id, { [k]: v })
                        else e.target.value = d[k]
                      }}
                    />
                  </label>
                ))}
                <p className="hint">
                  {t(
                    '地址变更后，在梯形图中匹配对应触点和线圈。',
                    'Match contacts and coils to the edited addresses.',
                  )}
                </p>
              </Group>
            )}
            <Group name={t('运行状态', 'Device status')} icon={<Activity />}>
              <div className="statusrow">
                {t('工作状态', 'Status')}
                <span className={f.faults.length ? 'bad' : 'green'}>
                  <i className="dot" />
                  {f.faults.length
                    ? t('急停', 'Stopped')
                    : f.signals[d.output]
                      ? t('运行中', 'Active')
                      : run === 'running'
                        ? t('待机', 'Idle')
                        : t('就绪', 'Ready')}
                </span>
              </div>
              <div className="statusrow">
                {t('输出信号', 'Output')}
                <code>
                  {d.output}{' '}
                  <em className={f.signals[d.output] ? 'green' : ''}>
                    {f.signals[d.output] ? 'ON' : 'OFF'}
                  </em>
                </code>
              </div>
              <div className="statusrow">
                {t('累计运行', 'Active time')}
                <code>{(f.uptime[d.id] ?? 0).toFixed(1)} s</code>
              </div>
              {['button', 'estop'].includes(d.kind) && (
                <button
                  className="outlinebtn"
                  onClick={() => input(d.input, f.signals[d.input] ? 0 : 1)}
                >
                  {f.signals[d.input]
                    ? t('释放', 'Release')
                    : t('按下', 'Press')}
                </button>
              )}
            </Group>
            {d.kind === 'hmi' && (
              <Group
                name={t('操作终端', 'Operator terminal')}
                icon={<Activity />}
              >
                <div className="statusrow">
                  {t('成品数量', 'Finished parts')}
                  <code>{f.total}</code>
                </div>
                <div className="statusrow">
                  {t('报警数量', 'Active alarms')}
                  <code>{f.faults.length}</code>
                </div>
                <button
                  className="outlinebtn"
                  onClick={() => control(run === 'running' ? 'pause' : 'run')}
                >
                  {run === 'running'
                    ? t('暂停生产', 'Pause production')
                    : t('启动生产', 'Start production')}
                </button>
              </Group>
            )}
          </div>
        </>
      ) : (
        <div className="empty">
          {t('选择场景中的设备以查看属性', 'Select an object to inspect it')}
        </div>
      )}
      <div className="plccard">
        <div className="livecap">
          <Radio size={14} />
          <b>{t('虚拟 PLC', 'Virtual PLC')}</b>
          <i className="dot green" />
          <small className="green">{t('在线', 'ONLINE')}</small>
        </div>
        <div className="plcmini">
          <div>
            {t('扫描周期', 'Scan cycle')}
            <strong>
              16.67 <small>ms</small>
            </strong>
          </div>
          <div>
            {t('扫描次数', 'Scans')}
            <strong>{f.scans}</strong>
          </div>
        </div>
        <button onClick={() => ui({ panel: 'ladder' })}>
          {t('打开梯形图', 'Open ladder logic')}
          <SquareArrowOutUpRight size={12} />
        </button>
      </div>
    </aside>
  )
}
