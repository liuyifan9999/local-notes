import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  PanelLeft,
  Search,
  ChevronRight,
  ChevronDown,
  Plus,
  FileText,
  Ellipsis,
  Printer,
  Download,
  BookOpen,
  FilePlus2,
} from 'lucide-react'
import Editor, { type Blocks } from './Editor'
import './style.css'

type Meta = { id: string; title: string; parent: string | null; rev: number }
type Page = Meta & { blocks: Blocks }
const name = (p: Meta) => p.title.trim() || '无标题'
async function api<T>(
  path: string,
  method = 'GET',
  data?: unknown,
): Promise<T> {
  const r = await fetch('/api/pages' + path, {
    method,
    ...(data
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {}),
  })
  const result = await r.json()
  if (!r.ok) throw new Error(result.error)
  return result
}
function download(page: Page) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(page, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'draft-' + page.id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

// Keep a single writer. Edits arriving during an in-flight save follow it with the new revision.
let current: Page,
  dirty = false,
  saving: Promise<void> | null = null,
  timer: number
let status = (message: string) => {
  void message
}
function save(): Promise<void> {
  clearTimeout(timer)
  if (saving) return saving
  if (!dirty) return Promise.resolve()
  saving = (async () => {
    try {
      while (dirty) {
        dirty = false
        const rev = await api<{ rev: number }>('/' + current.id, 'PUT', current)
        current.rev = rev.rev
      }
      status('')
    } catch (e) {
      dirty = true
      status(e instanceof Error ? e.message : String(e))
      throw e
    } finally {
      saving = null
    }
  })()
  return saving
}
function edit(change: Partial<Page>) {
  Object.assign(current, change)
  dirty = true
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    save().catch(() => {})
  }, 320)
}
window.addEventListener('beforeunload', (e) => {
  if (saving || dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save().catch(() => {})
})

const small = () => matchMedia('(max-width: 800px)').matches
function App() {
  const [pages, setPages] = useState<Meta[]>([])
  const [page, setPage] = useState<Page>()
  const [generation, remount] = useState(0)
  const [sidebar, setSidebar] = useState(!small())
  const [closed, setClosed] = useState<string[]>([])
  const [query, filter] = useState('')
  const [error, report] = useState('')
  const [busy, lock] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  const title = useRef<HTMLTextAreaElement>(null)
  const search = useRef<HTMLInputElement>(null)
  status = report
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu.current) menu.current.open = false
        if (small()) setSidebar(false)
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key === 's') {
          e.preventDefault()
          save().catch(() => {})
        }
        if (e.key === 'k') {
          e.preventDefault()
          setSidebar(true)
          requestAnimationFrame(() => search.current?.focus())
        }
      }
    }
    const click = (e: MouseEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node))
        menu.current.open = false
    }
    window.addEventListener('keydown', key)
    window.addEventListener('click', click)
    go(sessionStorage.getItem('last') || 'tangent', false, true)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('click', click)
    }
  }, [])
  async function go(id: string | null, create = false, initial = false) {
    if (busy) return
    lock(true)
    try {
      await save()
      if (create) id = (await api<Page>('', 'POST', { parent: id })).id
      const items = await api<Meta[]>('')
      if (initial && !items.some((p) => p.id === id)) id = items[0].id
      const next = await api<Page>('/' + id)
      current = next
      sessionStorage.setItem('last', next.id)
      setPages(items)
      setPage(next)
      remount((g) => g + 1)
      report('')
      filter('')
      let parent = next.parent
      const reveal: string[] = []
      while (parent) {
        reveal.push(parent)
        parent = items.find((p) => p.id === parent)?.parent ?? null
      }
      setClosed((prev) => prev.filter((i) => !reveal.includes(i)))
      if (small()) setSidebar(false)
      if (menu.current) menu.current.open = false
      document.querySelector('main')?.scrollTo(0, 0)
      if (create) requestAnimationFrame(() => title.current?.focus())
    } catch (e) {
      report(e instanceof Error ? e.message : String(e))
    } finally {
      lock(false)
    }
  }
  async function action(print: boolean) {
    if (menu.current) menu.current.open = false
    try {
      await save()
      if (print) {
        await document.fonts.ready
        window.print()
      } else location.href = '/api/export'
    } catch (e) {
      report(e instanceof Error ? e.message : String(e))
    }
  }
  useEffect(() => {
    if (page) document.title = name(page)
    if (title.current) {
      title.current.style.height = '0px'
      title.current.style.height = title.current.scrollHeight + 'px'
    }
  }, [page, sidebar])
  function tree(parent: string | null, depth = 0): React.ReactNode {
    return pages
      .filter((p) =>
        query
          ? p.title.toLowerCase().includes(query.toLowerCase())
          : p.parent === parent,
      )
      .map((p) => {
        const branch = pages.some((child) => child.parent === p.id) && !query
        const open = !closed.includes(p.id)
        return (
          <div key={p.id}>
            <div
              className={'row ' + (p.id === page?.id ? 'active' : '')}
              style={{ paddingLeft: 6 + depth * 15 }}
            >
              {branch ? (
                <button
                  title={open ? '折叠' : '展开'}
                  onClick={() =>
                    setClosed(
                      open
                        ? [...closed, p.id]
                        : closed.filter((id) => id !== p.id),
                    )
                  }
                >
                  {open ? <ChevronDown /> : <ChevronRight />}
                </button>
              ) : (
                <span className="icon">
                  <FileText />
                </span>
              )}
              <button
                className="label"
                title={name(p)}
                onClick={() => go(p.id)}
              >
                {name(p)}
              </button>
              <button
                className="add"
                title={'在「' + name(p) + '」下新建'}
                onClick={() => go(p.id, true)}
              >
                <Plus />
              </button>
            </div>
            {branch && open && tree(p.id, depth + 1)}
          </div>
        )
      })
  }
  const path: Meta[] = []
  for (
    let p: Meta | undefined = page;
    p;
    p = pages.find((v) => v.id === path[0].parent)
  )
    path.unshift(p)
  const children = pages.filter((p) => p.parent === page?.id)
  return (
    <div className="app">
      {sidebar && (
        <>
          <div className="veil" onClick={() => setSidebar(false)} />
          <aside>
            <div className="workspace">
              <BookOpen />
              我的笔记
              <button title="收起侧栏" onClick={() => setSidebar(false)}>
                <PanelLeft />
              </button>
            </div>
            <label>
              <Search />
              <input
                type="search"
                ref={search}
                placeholder="搜索标题"
                value={query}
                onChange={(e) => filter(e.target.value)}
              />
            </label>
            <div className="section">
              {query ? '搜索结果' : '页面'}
              <button title="新建页面" onClick={() => go(null, true)}>
                <Plus />
              </button>
            </div>
            <nav>{tree(null)}</nav>
            {!query && (
              <button className="new" onClick={() => go(null, true)}>
                <FilePlus2 />
                新建页面
              </button>
            )}
          </aside>
        </>
      )}
      <main>
        <header>
          {!sidebar && (
            <button title="展开侧栏" onClick={() => setSidebar(true)}>
              <PanelLeft />
            </button>
          )}
          <div className="crumbs">
            {path.map((p, i) => (
              <div key={p.id}>
                {i > 0 && <span>/</span>}
                <button onClick={() => go(p.id)}>{name(p)}</button>
              </div>
            ))}
          </div>
          {page && (
            <>
              <button
                className="pdf"
                title="打印或另存为 PDF"
                onClick={() => action(true)}
              >
                <Printer />
                <span>导出 PDF</span>
              </button>
              <details ref={menu}>
                <summary aria-label="更多">
                  <Ellipsis />
                </summary>
                <div className="menu">
                  <button onClick={() => go(page.id, true)}>
                    <Plus />
                    新建子页面
                  </button>
                  <button onClick={() => action(false)}>
                    <Download />
                    导出全部笔记 JSON
                  </button>
                </div>
              </details>
            </>
          )}
        </header>
        {error && (
          <div className="error" role="alert">
            {error}
            {page && (
              <button onClick={() => download(current)}>下载本页草稿</button>
            )}
            <button
              onClick={() =>
                page ? save().catch(() => {}) : location.reload()
              }
            >
              重试
            </button>
          </div>
        )}
        {page && (
          <article key={generation} inert={busy}>
            <textarea
              rows={1}
              ref={title}
              placeholder="无标题"
              aria-label="标题"
              value={page.title}
              onChange={(e) => {
                const value = e.target.value.replace(/[\n\r]/g, '')
                edit({ title: value })
                setPage({ ...current })
                setPages(
                  pages.map((p) =>
                    p.id === page.id ? { ...p, title: value } : p,
                  ),
                )
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  document.querySelector<HTMLElement>('.bn-editor')?.focus()
                }
              }}
            />
            <h1>{name(page)}</h1>
            <Editor
              blocks={page.blocks}
              onChange={(blocks) => edit({ blocks })}
            />
            {children.length > 0 && (
              <section>
                {children.map((c) => (
                  <button key={c.id} onClick={() => go(c.id)}>
                    <FileText />
                    {name(c)}
                  </button>
                ))}
              </section>
            )}
          </article>
        )}
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
