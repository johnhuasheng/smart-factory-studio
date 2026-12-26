import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Layers3,
  ChevronDown,
  ChevronRight,
  Play,
  Pause,
  Square,
  SkipForward,
  RotateCcw,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  MousePointer2,
  Move,
  Rotate3d,
  Scaling,
  Magnet,
  Grid2x2,
  Box,
  Scan,
  Maximize,
  PanelLeftOpen,
  PanelRightOpen,
  Sun,
  Moon,
  Globe,
  Settings2,
  BookOpen,
  Copy,
  Trash2,
  Group,
  Ungroup,
  Eye,
  LockKeyhole,
  AlignHorizontalJustifyStart,
  FilePlus2,
  Upload,
  Download,
  Clock3,
  Package,
  Activity,
  Timer,
  ShieldCheck,
  Keyboard,
  ArrowUpRight,
  Mouse,
  Link2,
  TriangleAlert,
} from 'lucide-react'
import Library from './ui/Library'
import Inspector from './ui/Inspector'
import Monitor from './ui/Monitor'
import { IconBtn, Modal, time, useT, Thumb } from './ui/shared'
import { Viewport } from './render/view'
import {
  read,
  useStore,
  ui,
  control,
  rate,
  view,
  notice,
  select,
  selected,
  save,
  library,
  loadProject,
  edit,
  change,
  undo,
  duplicate,
  remove,
  add,
  download,
} from './state'
import { example, titles, enTitles, validate } from './core/projects'
import { meta } from './core/catalog'
import { compile } from './core/plc'
import type { Project } from './core/types'
const viewOptions = [
  ['iso', '等轴测', 'Isometric'],
  ['top', '俯视', 'Top'],
  ['front', '正视', 'Front'],
  ['walk', '第一人称', 'Walk'],
] as const
const clip = (a: number, min: number, max: number) =>
  Math.min(max, Math.max(min, a))
export default function App() {
  let t = useT(),
    s = useStore(),
    p = s.project,
    f = s.frame
  let [menu, M] = useState(''),
    [modal, D] = useState(''),
    [left, L] = useState(window.innerWidth > 800),
    [right, R] = useState(window.innerWidth > 1050),
    [lw, LW] = useState(222),
    [rw, RW] = useState(252),
    [dh, DH] = useState(191),
    [fold, F] = useState(false),
    [saved, SS] = useState<Project[]>([]),
    [newName, NN] = useState(''),
    [err, E] = useState('')
  let host = useRef<HTMLDivElement>(null),
    vp = useRef<Viewport | null>(null),
    importer = useRef<HTMLInputElement>(null),
    glb = useRef<HTMLInputElement>(null)
  let pname =
    s.en && p.scenario >= 0 && p.name === titles[p.scenario]
      ? enTitles[p.scenario]
      : p.name
  const fileSave = () => {
    save().catch((e) => notice(String(e)))
  }
  const openProjects = () => {
    library()
      .then(SS)
      .catch((e) => notice(String(e)))
    D('projects')
  }
  const fullscreen = () => {
    ;(document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch((e) => notice(String(e)))
  }
  useEffect(() => {
    if (!host.current) return
    try {
      vp.current = new Viewport(host.current)
    } catch (e) {
      E(String(e))
    }
    return () => vp.current?.dispose()
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = s.light ? 'light' : 'dark'
    document.documentElement.lang = s.en ? 'en' : 'zh-CN'
  }, [s.light, s.en])
  useEffect(() => {
    function click(e: PointerEvent) {
      if (!(e.target as HTMLElement).closest('.menubox')) M('')
    }
    window.addEventListener('pointerdown', click)
    return () => window.removeEventListener('pointerdown', click)
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest(
          'input,select,textarea,[role="dialog"]',
        ) ||
        modal
      )
        return
      let k = e.key.toLowerCase(),
        cmd = e.ctrlKey || e.metaKey
      if (cmd && ['s', 'd', 'z', 'y', 'a', 'o'].includes(k)) {
        e.preventDefault()
        if (k === 's') fileSave()
        if (k === 'd') duplicate()
        if (k === 'z') undo(e.shiftKey)
        if (k === 'y') undo(true)
        if (k === 'a') ui({ sel: read().project.devices.map((d) => d.id) })
        if (k === 'o') openProjects()
        return
      }
      if (k === 'delete') remove()
      if (k === 'escape') {
        M('')
        select('')
      }
      if (k === 'f') ui({ focus: read().focus + 1 })
      if (k === ' ') {
        e.preventDefault()
        control(read().run === 'running' ? 'pause' : 'run')
      }
      if (read().view !== 'walk' && ['v', 'w', 'e', 'r'].includes(k))
        ui({
          tool: (
            { v: 'select', w: 'translate', e: 'rotate', r: 'scale' } as Record<
              string,
              string
            >
          )[k],
        })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [modal])
  function resize(e: React.PointerEvent, k: string) {
    e.preventDefault()
    let x = e.clientX,
      y = e.clientY,
      el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    let move = (ev: PointerEvent) => {
      if (k === 'l')
        LW(
          clip(
            lw + ev.clientX - x,
            172,
            Math.min(360, window.innerWidth * 0.31),
          ),
        )
      if (k === 'r')
        RW(
          clip(
            rw + x - ev.clientX,
            205,
            Math.min(410, window.innerWidth * 0.32),
          ),
        )
      if (k === 'b')
        DH(clip(dh + y - ev.clientY, 118, window.innerHeight * 0.55))
    }
    let up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  function choose(project: Project) {
    if (
      s.dirty &&
      !window.confirm(
        t(
          '切换工程会放弃未保存的编辑，继续吗？',
          'Discard unsaved edits and switch projects?',
        ),
      )
    )
      return
    loadProject(project)
    D('')
    M('')
  }
  function toggle(k: 'grid' | 'snap' | 'walls' | 'roof' | 'fences') {
    ui({ [k]: !read()[k] })
  }
  function item(icon: ReactNode, label: string, fn: () => void, shortcut = '') {
    return (
      <button
        className="menuitem"
        onClick={() => {
          M('')
          fn()
        }}
      >
        {icon}
        <span>{label}</span>
        <small>{shortcut}</small>
      </button>
    )
  }
  function dropdown(
    key: string,
    button: ReactNode,
    content: ReactNode,
    cls = '',
  ) {
    return (
      <div className={'menubox ' + cls}>
        <button
          className={menu === key ? 'open' : ''}
          onClick={() => M(menu === key ? '' : key)}
        >
          {button}
        </button>
        {menu === key && <div className="popmenu">{content}</div>}
      </div>
    )
  }
  const fileItems = (
    <>
      {item(
        <FolderOpen />,
        t('打开工程 / 示例', 'Open project / examples'),
        openProjects,
        'Ctrl O',
      )}
      {item(<FilePlus2 />, t('新建空白工程', 'New empty project'), () => {
        NN('')
        D('new')
      })}
      {item(<Save />, t('保存工程', 'Save project'), fileSave, 'Ctrl S')}
      {item(<Copy />, t('保存为独立副本', 'Save independent copy'), () =>
        save(true).catch((e) => notice(String(e))),
      )}
      {item(<PencilIcon />, t('重命名工程', 'Rename project'), () => {
        NN(p.name)
        D('rename')
      })}
      <hr />
      {item(<Upload />, t('导入工程 JSON', 'Import project JSON'), () =>
        importer.current?.click(),
      )}
      {item(<Download />, t('导出工程 JSON', 'Export project JSON'), () =>
        download(
          p.name + '.json',
          new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
        ),
      )}
      {item(
        <Upload />,
        t('为选中设备导入 GLB', 'Import GLB for selection'),
        () =>
          s.sel.length
            ? glb.current?.click()
            : notice(t('请先选择设备', 'Select a device first')),
      )}
    </>
  )
  const editItems = (
    <>
      {item(<Undo2 />, t('撤销', 'Undo'), () => undo(), 'Ctrl Z')}
      {item(<Redo2 />, t('重做', 'Redo'), () => undo(true), 'Ctrl Y')}
      {item(<Copy />, t('复制设备', 'Duplicate'), duplicate, 'Ctrl D')}
      {item(<Trash2 />, t('删除设备', 'Delete'), remove, 'Del')}
      <hr />
      {item(<Group />, t('选中设备编组', 'Group selection'), () => {
        let g = crypto.randomUUID()
        selected((d) => {
          d.group = g
        })
      })}
      {item(<Ungroup />, t('解散组', 'Ungroup'), () =>
        selected((d) => {
          d.group = ''
        }),
      )}
      {item(
        <AlignHorizontalJustifyStart />,
        t('沿 X 轴对齐', 'Align X positions'),
        () => {
          let x = p.devices.find((d) => s.sel.includes(d.id))?.pos[0]
          if (x !== undefined)
            selected((d) => {
              d.pos[0] = x
            })
        },
      )}
      {item(<LockKeyhole />, t('锁定 / 解锁', 'Toggle lock'), () =>
        selected((d) => {
          d.locked = !d.locked
        }, true),
      )}
      {item(<Eye />, t('隐藏 / 显示', 'Toggle visibility'), () =>
        selected((d) => {
          d.hidden = !d.hidden
        }),
      )}
    </>
  )
  const settings = (
    <>
      {item(
        s.light ? <Moon /> : <Sun />,
        t('切换明暗主题', 'Toggle theme'),
        () => ui({ light: !s.light }),
      )}
      {item(<Globe />, s.en ? '简体中文' : 'English', () => ui({ en: !s.en }))}
      {item(<Maximize />, t('全屏', 'Fullscreen'), fullscreen)}
      {item(<Settings2 />, t('画质与场景显示', 'Graphics & visibility'), () =>
        D('settings'),
      )}
    </>
  )
  const tools = [
    ['select', MousePointer2, t('选择', 'Select'), 'V'],
    ['translate', Move, t('移动', 'Move'), 'W'],
    ['rotate', Rotate3d, t('旋转', 'Rotate'), 'E'],
    ['scale', Scaling, t('缩放', 'Scale'), 'R'],
  ] as const
  return (
    <main
      className="app"
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).tagName === 'CANVAS') e.preventDefault()
      }}
    >
      <header className="topbar">
        <div className="brand">
          <div className="brandmark">
            <Layers3 strokeWidth={2.6} />
          </div>
          <div>
            <strong>{t('智造世界', 'Smart Factory')}</strong>
            <small>FACTORY STUDIO</small>
          </div>
        </div>
        <nav>
          {dropdown('file', t('文件', 'File'), fileItems)}
          {dropdown('edit', t('编辑', 'Edit'), editItems)}
          {dropdown(
            'view',
            t('视图', 'View'),
            <>
              {viewOptions.map(([v, zh, en]) => (
                <div key={v}>{item(<Box />, t(zh, en), () => view(v))}</div>
              ))}
              <hr />
              {settings}
            </>,
          )}
          {dropdown(
            'sim',
            t('仿真', 'Simulation'),
            <>
              {item(<Play />, t('运行 / 继续', 'Run / resume'), () =>
                control('run'),
              )}
              {item(<Pause />, t('暂停', 'Pause'), () => control('pause'))}
              {item(<SkipForward />, t('单步', 'Step'), () => control('step'))}
              {item(<RotateCcw />, t('复位', 'Reset'), () => control('reset'))}
            </>,
          )}
          {dropdown(
            'help',
            t('帮助', 'Help'),
            <>
              {item(<BookOpen />, t('案例运行说明', 'Case instructions'), () =>
                D('guide'),
              )}
              {item(<Keyboard />, t('操作快捷键', 'Keyboard shortcuts'), () =>
                D('keys'),
              )}
            </>,
          )}
        </nav>
        <div className="spacer" />
        <div className="runcontrol">
          <button
            className="runbtn"
            disabled={!s.ready}
            onClick={() => control(s.run === 'running' ? 'pause' : 'run')}
          >
            {s.run === 'running' ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
            {s.run === 'running'
              ? t('暂停仿真', 'Pause')
              : s.run === 'paused'
                ? t('继续仿真', 'Resume')
                : t('运行仿真', 'Run simulation')}
          </button>
          <IconBtn
            title={t('停止仿真', 'Stop simulation')}
            disabled={s.run === 'ready'}
            onClick={() => control('stop')}
          >
            <Square />
          </IconBtn>
          <IconBtn
            title={t('单步运行', 'Single step')}
            onClick={() => control('step')}
            disabled={s.run === 'running'}
          >
            <SkipForward />
          </IconBtn>
          <IconBtn
            title={t('复位仿真', 'Reset simulation')}
            onClick={() => control('reset')}
          >
            <RotateCcw />
          </IconBtn>
        </div>
        <label className="speed">
          <select
            value={s.speed}
            aria-label="Simulation speed"
            onChange={(e) => rate(+e.target.value)}
          >
            {[0.25, 0.5, 1, 2, 4].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <i className="vline" />
        <IconBtn title={t('设置', 'Settings')} onClick={() => D('settings')}>
          <Settings2 />
        </IconBtn>
      </header>
      <div className="commandbar">
        <div className="projectbtn menubox">
          <FolderOpen />
          <button onClick={openProjects}>
            <small>{t('工程', 'Project')}</small>
            <ChevronRight />
            {pname}
            {s.dirty ? ' *' : ''}
            <ChevronDown />
          </button>
        </div>
        <i className="vline" />
        <IconBtn title={t('保存工程', 'Save project')} onClick={fileSave}>
          <Save />
        </IconBtn>
        <IconBtn
          title={t('撤销', 'Undo')}
          disabled={!s.history.length}
          onClick={() => undo()}
        >
          <Undo2 />
        </IconBtn>
        <IconBtn
          title={t('重做', 'Redo')}
          disabled={!s.future.length}
          onClick={() => undo(true)}
        >
          <Redo2 />
        </IconBtn>
        <i className="vline" />
        {tools.map(([key, Icon, label, k]) => (
          <IconBtn
            key={key}
            active={s.tool === key}
            title={label + ' (' + k + ')'}
            onClick={() => ui({ tool: key })}
          >
            <Icon />
          </IconBtn>
        ))}
        <i className="vline" />
        <IconBtn
          active={s.snap}
          title={t('网格吸附', 'Grid snapping')}
          onClick={() => toggle('snap')}
        >
          <Magnet />
        </IconBtn>
        <IconBtn
          active={s.grid}
          title={t('显示网格', 'Grid visibility')}
          onClick={() => toggle('grid')}
        >
          <Grid2x2 />
        </IconBtn>
        <div className="spacer" />
        <button className="guidebtn" onClick={() => D('guide')}>
          <BookOpen />
          {t('案例说明', 'Case guide')}
        </button>
      </div>
      <div
        className="workspace"
        style={{
          gridTemplateColumns:
            (left ? lw + 'px 4px ' : '0px 0px ') +
            'minmax(0,1fr) ' +
            (right ? '4px ' + rw + 'px' : '0px 0px'),
        }}
      >
        <div className="sidewrap">
          {left && <Library collapse={() => L(false)} />}
        </div>
        <div className="resizer" onPointerDown={(e) => resize(e, 'l')} />
        <div className="center">
          <div className="viewhead">
            {!left && (
              <IconBtn
                title={t('展开资源库', 'Open library')}
                onClick={() => L(true)}
              >
                <PanelLeftOpen />
              </IconBtn>
            )}
            <div className="viewporttab">
              <Box />
              {t('场景视图', 'Scene view')}
            </div>
            <span className="viewtag">3D</span>
            <div className="spacer" />
            <button
              onClick={() => ui({ focus: s.focus + 1 })}
              title={t('聚焦选中物体', 'Focus selection')}
            >
              <Scan />
            </button>
            <button title={t('全屏', 'Fullscreen')} onClick={fullscreen}>
              <Maximize />
            </button>
            {!right && (
              <IconBtn
                title={t('展开属性', 'Open inspector')}
                onClick={() => R(true)}
              >
                <PanelRightOpen />
              </IconBtn>
            )}
          </div>
          <div className="stage">
            <div
              className="canvas-host"
              ref={host}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('application/sfs'))
                  e.preventDefault()
              }}
              onDrop={(e) => {
                e.preventDefault()
                let kind = e.dataTransfer.getData('application/sfs')
                if (meta(kind) && vp.current)
                  add(kind, vp.current.ground(e.clientX, e.clientY))
              }}
            />
            {err && (
              <div className="rendererr">
                <TriangleAlert />
                WebGL · {err}
              </div>
            )}
            <div className="scenetitle">
              <div className="scenecap">
                <span className="orangebar" />
                {p.scenario >= 0 ? 'DEMO PROJECT' : 'LOCAL PROJECT'}
                <i />{' '}
                {p.scenario >= 0
                  ? String(p.scenario + 1).padStart(2, '0')
                  : '01'}
              </div>
              <h1>{pname}</h1>
              <div className="scenesub">
                <span
                  className={'statebadge ' + (f.faults.length ? 'fault' : '')}
                >
                  <i className="dot" />
                  {f.faults.length
                    ? t('报警', 'Alarm')
                    : s.run === 'running'
                      ? t('运行中', 'Running')
                      : s.run === 'paused'
                        ? t('已暂停', 'Paused')
                        : t('仿真就绪', 'Ready')}
                </span>
                <small>
                  {p.devices.length} {t('台设备', 'devices')}
                </small>
              </div>
            </div>
            <div className="viewpicker">
              <Box />
              <select
                value={s.view}
                aria-label="Camera view"
                onChange={(e) => view(e.target.value)}
              >
                {viewOptions.map(([v, zh, en]) => (
                  <option key={v} value={v}>
                    {t(zh, en)}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
            <div className="viewlegend">
              <Mouse size={12} />
              {s.view === 'walk'
                ? t('WASD 漫游 · 拖动转向', 'WASD walk · drag to look')
                : t('拖动旋转 · 滚轮缩放', 'Drag to orbit · Scroll to zoom')}
            </div>
            <button
              className="axes"
              title={t('恢复等轴测视图', 'Reset isometric view')}
              onClick={() => view('iso')}
            >
              <i className="ax y">Y</i>
              <i className="ax z">Z</i>
              <i className="ax x">X</i>
            </button>
          </div>
          <div className="telemetry">
            {[
              [Package, t('累计产量', 'Output'), f.total, t('件', 'pcs')],
              [
                ShieldCheck,
                t('合格率', 'Yield'),
                f.total ? ((f.good / f.total) * 100).toFixed(1) : '—',
                '%',
              ],
              [
                Timer,
                t('平均节拍', 'Cycle time'),
                f.cycles.length
                  ? (
                      f.cycles.reduce((a, b) => a + b, 0) / f.cycles.length
                    ).toFixed(1)
                  : '—',
                's',
              ],
              [Clock3, t('仿真时间', 'Sim time'), time(f.time), ''],
            ].map(([Icon, n, v, u]) => {
              let Sym = Icon as typeof Box
              return (
                <div key={String(n)}>
                  <Sym />
                  <div>
                    <small>{String(n)}</small>
                    <strong>
                      {v as string}
                      <em>{String(u)}</em>
                    </strong>
                  </div>
                </div>
              )
            })}
          </div>
          <div
            className="horizontalresize"
            onPointerDown={(e) => resize(e, 'b')}
          />
          <div style={{ height: fold ? 35 : dh }} className="dockwrap">
            <Monitor collapsed={fold} toggle={() => F(!fold)} />
          </div>
        </div>
        <div className="resizer" onPointerDown={(e) => resize(e, 'r')} />
        <div className="sidewrap">
          {right && <Inspector collapse={() => R(false)} />}
        </div>
      </div>
      <footer className="statusbar">
        <span>
          <i className="dot green" />
          {t('系统在线', 'System online')}
        </span>
        <i />
        <span>
          <Link2 />
          {t('本地仿真', 'Local simulation')}
        </span>
        <div className="spacer" />
        <span>
          {s.run === 'running' ? s.fps + ' FPS' : t('按需渲染', 'On-demand')}
        </span>
        <i />
        <span>WebGL 2</span>
        <i />
        <span>{t('单位', 'Units')} · m</span>
        <i />
        <span>v1.0.0</span>
      </footer>
      {s.note && (
        <div role="status" className="toast">
          <Activity />
          {s.note}
        </div>
      )}
      <input
        ref={importer}
        hidden
        type="file"
        accept=".json"
        onChange={async (e) => {
          let file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            let a = JSON.parse(await file.text())
            if (!validate(a))
              throw Error(t('工程结构无效', 'Invalid project structure'))
            let errors = compile(a.program)
            if (errors.length) throw Error(errors.join(' / '))
            choose(a)
          } catch (e) {
            notice(String(e))
          }
        }}
      />
      <input
        ref={glb}
        hidden
        type="file"
        accept=".glb"
        onChange={async (e) => {
          let file = e.target.files?.[0],
            id = read().sel[0]
          e.target.value = ''
          if (!file || !id) return
          try {
            let data = await file.arrayBuffer()
            if (new DataView(data).getUint32(0, true) !== 0x46546c67)
              throw Error('Invalid GLB')
            let reader = new FileReader()
            reader.onload = () => change(id, { model: String(reader.result) })
            reader.readAsDataURL(
              new Blob([data], { type: 'model/gltf-binary' }),
            )
          } catch (e) {
            notice(String(e))
          }
        }}
      />
      {modal === 'projects' && (
        <Modal
          title={t('工程浏览器', 'Project browser')}
          onClose={() => D('')}
          wide
        >
          <div className="projectlist">
            <h3>{t('内置示范工程', 'Example projects')}</h3>
            {titles.map((z, i) => (
              <button key={z} onClick={() => choose(example(i))}>
                <Thumb
                  kind={['roller', 'sorter', 'robot', 'packer', 'station'][i]}
                />
                <div>
                  <small>DEMO {String(i + 1).padStart(2, '0')}</small>
                  <b>{t(z, enTitles[i])}</b>
                </div>
                <ArrowUpRight />
              </button>
            ))}
            <h3>{t('本机工程', 'Local projects')}</h3>
            {saved.length ? (
              saved.map((v) => (
                <button key={v.id} onClick={() => choose(v)}>
                  <FolderOpen />
                  <b>{v.name}</b>
                  <ArrowUpRight />
                </button>
              ))
            ) : (
              <p>
                {t('保存后的工程将显示在这里。', 'Saved projects appear here.')}
              </p>
            )}
            <button
              className="outlinebtn"
              onClick={() => {
                NN('')
                D('new')
              }}
            >
              <FilePlus2 />
              {t('新建空白工程', 'New empty project')}
            </button>
          </div>
        </Modal>
      )}
      {(modal === 'new' || modal === 'rename') && (
        <Modal
          title={
            modal === 'new'
              ? t('新建工程', 'New project')
              : t('重命名', 'Rename')
          }
          onClose={() => D('')}
        >
          <form
            className="formbody"
            onSubmit={(e) => {
              e.preventDefault()
              if (!newName.trim()) return
              if (modal === 'rename') {
                edit((p) => {
                  p.name = newName.trim()
                })
                D('')
              } else
                choose({
                  version: 1,
                  id: crypto.randomUUID(),
                  name: newName.trim(),
                  scenario: -1,
                  devices: [],
                  program: [],
                  guide: '',
                  fault: '',
                })
            }}
          >
            <label>
              {t('工程名称', 'Project name')}
              <input
                autoFocus
                required
                value={newName}
                onChange={(e) => NN(e.target.value)}
              />
            </label>
            <button className="orangebtn">{t('确定', 'Confirm')}</button>
          </form>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal
          title={t('工作区设置', 'Workspace settings')}
          onClose={() => D('')}
        >
          <div className="formbody">
            <label>
              {t('界面语言', 'Language')}
              <select
                value={s.en ? 'en' : 'zh'}
                onChange={(e) => ui({ en: e.target.value === 'en' })}
              >
                <option value="zh">简体中文</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              {t('画面质量', 'Graphics quality')}
              <select
                value={s.quality}
                onChange={(e) => ui({ quality: e.target.value })}
              >
                {['low', 'medium', 'high', 'ultra'].map((q, i) => (
                  <option key={q} value={q}>
                    {t(['低', '中', '高', '极高'][i], q)}
                  </option>
                ))}
              </select>
            </label>
            {(
              [
                ['light', t('浅色主题', 'Light theme')],
                ['walls', t('显示厂房墙壁', 'Factory walls')],
                ['roof', t('显示厂房屋顶', 'Factory roof')],
                ['fences', t('显示安全围栏', 'Safety fencing')],
                ['grid', t('显示地面网格', 'Ground grid')],
              ] as const
            ).map(([k, n]) => (
              <label key={k} className="checkline">
                {n}
                <input
                  type="checkbox"
                  checked={s[k]}
                  onChange={() => ui({ [k]: !s[k] })}
                />
              </label>
            ))}
          </div>
        </Modal>
      )}
      {modal === 'guide' && (
        <Modal title={t('案例运行说明', 'Case guide')} onClose={() => D('')}>
          <div className="formbody guide">
            <div className="eyebrow">SIMULATION GUIDE</div>
            <h2>{pname}</h2>
            <p>
              {s.en && p.scenario >= 0
                ? [
                    'The feeder releases parts onto the belt. A photoelectric sensor counts passing parts before collection.',
                    'The color sensor identifies orange-marked parts. The sorter diverts them to the branch. Other parts continue to the main collector.',
                    'The arm picks incoming parts and transfers them onto the independent output conveyor.',
                    'The packing gantry seals cartons. The palletizer stacks finished cartons.',
                    'Parts pass through machining, inspection, sealing and palletizing.',
                  ][p.scenario]
                : p.guide ||
                  t(
                    '从设备库拖入设备，在梯形图中编写控制网络。',
                    'Add equipment and create PLC networks.',
                  )}
            </p>
            <h3>{t('运行与复位', 'Run and reset')}</h3>
            <p>
              {t(
                '点击「运行仿真」，在 I/O 监控中观察触点变化。暂停可保持现场，单步推进一个 1/60 秒扫描周期。复位恢复初始设备与物料。',
                'Run the simulation and observe the I/O monitor. Pause freezes the scene. Step advances one 1/60 s scan. Reset restores the initial scene.',
              )}
            </p>
            <h3>{t('故障排查', 'Troubleshooting')}</h3>
            <p>
              {s.en
                ? 'Check the emergency stop, PLC mappings, conveyor joints and collection point.'
                : p.fault || '检查 PLC 映射和设备间距。'}
            </p>
            <button
              className="orangebtn"
              onClick={() => {
                D('')
                control('run')
              }}
            >
              <Play />
              {t('运行仿真', 'Run simulation')}
            </button>
          </div>
        </Modal>
      )}
      {modal === 'keys' && (
        <Modal
          title={t('操作快捷键', 'Keyboard shortcuts')}
          onClose={() => D('')}
        >
          <div className="formbody">
            {[
              ['Space', t('运行 / 暂停', 'Run / pause')],
              [
                'V / W / E / R',
                t(
                  '选择 / 移动 / 旋转 / 缩放',
                  'Select / move / rotate / scale',
                ),
              ],
              ['Shift + Click', t('多选设备', 'Select multiple devices')],
              ['F', t('聚焦选中设备', 'Focus selection')],
              ['Ctrl + D', t('复制选中设备', 'Duplicate selection')],
              ['W A S D', t('第一人称漫游', 'First-person movement')],
            ].map(([k, n]) => (
              <div className="statusrow" key={k}>
                {n}
                <kbd>{k}</kbd>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </main>
  )
}
function PencilIcon() {
  return <Settings2 />
}
