import { useState } from 'react'
import {
  Boxes,
  Search,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  Box,
  Layers3,
  Eye,
  EyeOff,
  LockKeyhole,
  GripVertical,
  ListTree,
  MousePointer2,
} from 'lucide-react'
import { useStore, add, select, change } from '../state'
import { catalog, categories, catEn, meta } from '../core/catalog'
import { IconBtn, Thumb, useT, nameOf } from './shared'
export default function Library({ collapse }: { collapse: () => void }) {
  let t = useT(),
    en = useStore((s) => s.en),
    p = useStore((s) => s.project),
    sel = useStore((s) => s.sel)
  let [q, setQ] = useState(''),
    [cat, C] = useState(-1),
    [tree, S] = useState(false)
  let featured = [
    'belt',
    'roller',
    'robot',
    'photo',
    'source',
    'box',
    'cabinet',
    'sorter',
    'curve',
    'color',
    'packer',
    'pallet',
  ]
  let entries = (
    cat === -1 && !q
      ? featured.map((k) => meta(k))
      : catalog.filter((c) => cat < 0 || c.cat === cat)
  ).filter((c) =>
    (c.name + c.kind + c.en).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <aside className="library side">
      <div className="panelhead">
        <Boxes size={16} />
        <b>{t('设备资源库', 'Asset library')}</b>
        <IconBtn title={t('折叠资源库', 'Collapse library')} onClick={collapse}>
          <PanelLeftClose />
        </IconBtn>
      </div>
      <div className="side-tabs">
        <button className={!tree ? 'chosen' : ''} onClick={() => S(false)}>
          <Box />
          {t('设备库', 'Assets')}
        </button>
        <button className={tree ? 'chosen' : ''} onClick={() => S(true)}>
          <ListTree />
          {t('场景树', 'Hierarchy')}
        </button>
      </div>
      <div className="search">
        <Search />
        <input
          aria-label={t('搜索设备', 'Search assets')}
          placeholder={t('搜索设备…', 'Search equipment…')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {!tree ? (
        <>
          <div className="catselect">
            <Layers3 />
            <select
              aria-label={t('设备分类', 'Asset category')}
              value={cat}
              onChange={(e) => C(+e.target.value)}
            >
              <option value={-1}>{t('常用设备', 'Featured equipment')}</option>
              <option value={-2}>{t('全部设备', 'All equipment')}</option>
              {categories.map((n, i) => (
                <option key={n} value={i}>
                  {en ? catEn[i] : n}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
          <div className="libscroll">
            <div className="eyebrow libcap">
              {t('设备模型', 'EQUIPMENT MODELS')}
              <span>{String(entries.length).padStart(2, '0')}</span>
            </div>
            <div className="assets">
              {entries.map((c) => (
                <button
                  className="asset"
                  key={c.kind}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/sfs', c.kind)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onDoubleClick={() => add(c.kind, [0, 0, 2])}
                  title={t(
                    '拖入场景或双击添加',
                    'Drag into scene or double-click to add',
                  )}
                >
                  <div className="asset-view">
                    <Thumb kind={c.kind} />
                    <GripVertical className="grip" />
                  </div>
                  <div className="asset-title">{en ? c.en : c.name}</div>
                </button>
              ))}
            </div>
            {!entries.length && (
              <p>{t('没有匹配设备', 'No matching assets')}</p>
            )}
          </div>
          <div className="libfoot">
            <MousePointer2 />
            {t('拖拽设备至场景', 'Drag equipment into the scene')}
          </div>
        </>
      ) : (
        <div className="tree">
          <div className="eyebrow">
            {t('设备列表', 'SCENE OBJECTS')} · {p.devices.length}
          </div>
          {p.devices
            .filter((d) =>
              (d.name + d.id + meta(d.kind).en)
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .map((d) => (
              <div key={d.id} className={sel.includes(d.id) ? 'selected' : ''}>
                <button onClick={(e) => select(d.id, e.ctrlKey || e.shiftKey)}>
                  <ChevronRight size={12} />
                  <Box size={13} />
                  <span>
                    {nameOf(d, en)} <small>{d.id}</small>
                  </span>
                  {d.locked && <LockKeyhole size={11} />}
                </button>
                <IconBtn
                  title={t('显示 / 隐藏', 'Show / hide')}
                  onClick={() => change(d.id, { hidden: !d.hidden })}
                >
                  {d.hidden ? <EyeOff /> : <Eye />}
                </IconBtn>
              </div>
            ))}
        </div>
      )}
    </aside>
  )
}
