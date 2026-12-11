import { reportServiceFailure } from '../../shared/lib/serviceTelemetry.js'
import CalendarPrevention from './CalendarPrevention.jsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EVENT_TYPES, DAYS, civil, addDays, monday, monthDays, labelDate, todayLima, minutes, timeLabel, eventsOn, timedEventGroups, validateEvent, eventPayload, eventGeometry, CALENDAR_PIXELS_PER_MINUTE } from '../../core/calendar/calendarModel.js'
import './OfficialCalendar.css'
import TextToTasks from './TextToTasks.jsx'
import ExcelScheduleImport from './ExcelScheduleImport.jsx'

const FIELDS = 'id,student_id,title,description,date,start_date,end_date,color,event_type,start_time,end_time,location,course_id,repeat_rule,repeat_until'
const TASK_FIELDS = 'id,student_id,title,due_date,completed,course_id'
const blank = day => ({ title: '', description: '', date: day, start_date: null, end_date: null, color: 'gris', event_type: 'personal', start_time: '08:00', end_time: '09:00', location: '', course_id: '', repeat_rule: 'none', repeat_until: '' })
function Icon({ name }) {
  const paths = { left: <path d="m14 6-6 6 6 6"/>, right: <path d="m10 6 6 6-6 6"/>, plus: <path d="M12 5v14M5 12h14"/>, check: <path d="m5 12 4 4 10-10"/>, cal: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 11h16"/></>, edit: <><path d="m14 5 5 5M4 20l5-1L20 8l-5-5L4 14z"/></>, trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6m4-6v6"/></> }
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
function TimedDay({ events, firstHour, busy, onEdit, span }) {
  const button = (e, clustered = false) => <button key={e.id} className={`ev2 y-${e.event_type}${clustered ? ' sc-cluster-item' : e.end - e.start < 30 ? ' sc-short' : ''}`} disabled={busy}
    title={`${e.title} · ${span(e)}${e.location ? ` · ${e.location}` : ''}`} aria-label={`${e.title}, ${span(e)}. Editar evento`} onClick={event => onEdit(e, event.currentTarget)}
    style={clustered ? undefined : { ...eventGeometry(e, firstHour), left: 2, width: 'calc(100% - 4px)' }}>
    <b>{e.title}</b><small>{span(e)}</small>{e.location && (clustered || e.end - e.start >= 60) && <small>{e.location}</small>}
  </button>
  return timedEventGroups(events).map(group => group.events.length === 1 ? button(group.events[0]) : <div key={group.id} className="sc-overlap-group" role="group" aria-label="Clases con horarios superpuestos"
    style={{ ...eventGeometry(group, firstHour), left: 2, width: 'calc(100% - 4px)' }}>
    <span className="sc-overlap-label">Cruce de horarios</span><div className="sc-overlap-list">{group.events.map(e => button(e, true))}</div>
  </div>)
}
function OfficialCalendar({ client, user, courses, onBusy }) {
  const [day, setDay] = useState(todayLima), [view, setView] = useState(() => window.matchMedia('(max-width:860px)').matches ? 'agenda' : 'week')
  const [allTaskDates, setAllTaskDates] = useState(false)
  const [events, setEvents] = useState([]), [tasks, setTasks] = useState([]), [state, setState] = useState('loading')
  const [hidden, setHidden] = useState(new Set()), [draft, setDraft] = useState(null), [taskDraft, setTaskDraft] = useState(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [deleting, setDeleting] = useState(false)
  const lock = useRef(false), alive = useRef(true), generation = useRef(0), editor = useRef(null), createButton = useRef(null), taskCreateButton = useRef(null), previousFocus = useRef(null)
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; generation.current++ } }, [])
  useEffect(() => { if(state==='ready')window.dispatchEvent(new CustomEvent('lyra-calendar-updated',{detail:{userId:user.id,events,tasks}})) },[events,tasks,state])
  useLayoutEffect(() => {
    if (!editor.current) return
    const frame = requestAnimationFrame(() => {
      const panel = editor.current
      if (!panel) return
      const page = panel.closest('#page')
      if (page) {
        const offset = parseFloat(getComputedStyle(panel).scrollMarginTop) || 0
        const top = page.scrollTop + panel.getBoundingClientRect().top - page.getBoundingClientRect().top - offset
        page.scrollTo({ top, behavior: 'instant' })
      } else panel.scrollIntoView({ block: 'start', behavior: 'instant' })
      panel.querySelector('input')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [draft?.id, !!draft, taskDraft?.id, !!taskDraft])
  async function verify() {
    const result = await client.auth.getUser()
    if (result.error || result.data.user?.id !== user.id) throw new Error('session')
  }
  async function readRows(table, fields) {
    const rows = []
    for (let offset = 0; ; offset += 500) {
      const result = await client.from(table).select(fields).eq('student_id', user.id).order('created_at').order('id').range(offset, offset + 499)
      if (result.error) return result
      rows.push(...(result.data || []))
      if (!alive.current || (result.data || []).length < 500) return { data: rows, error: null }
    }
  }
  async function load() {
    if (lock.current) return
    const revision = ++generation.current
    setState('loading'); setError('')
    try {
      await verify()
      const results = await Promise.all([
        readRows('calendar_events', FIELDS),
        readRows('calendar_tasks', TASK_FIELDS)
      ])
      if (results.some(r => r.error)) throw new Error('read')
      if (alive.current && revision === generation.current) { setEvents(results[0].data || []); setTasks(results[1].data || []); setState('ready') }
    } catch { void reportServiceFailure(client,user.id,'calendar_load'); if (alive.current && revision === generation.current) { setState('error'); setError('No pudimos cargar tu calendario. Reintenta; si el problema continúa, la configuración de la cuenta necesita revisión.') } }
  }
  async function write(table, payload, id, remove = false) {
    if (lock.current) return false
    lock.current = true; setBusy(true); onBusy(true); setError(''); setMessage('')
    try {
      await verify()
      let query = client.from(table)
      query = remove ? query.delete() : id ? query.update(payload) : query.insert({ ...payload, student_id: user.id, id: crypto.randomUUID() })
      if (id) query = query.eq('student_id', user.id).eq('id', id)
      const result = await query.select(table === 'calendar_events' ? FIELDS : TASK_FIELDS).single()
      if (result.error || !result.data) throw new Error('write')
      if (!alive.current) return false
      const setter = table === 'calendar_events' ? setEvents : setTasks
      setter(previous => remove ? previous.filter(e => e.id !== id) : id ? previous.map(e => e.id === id ? result.data : e) : [...previous, result.data])
      setMessage(remove ? 'Eliminado de tu cuenta.' : 'Guardado en tu cuenta.')
      return true
    } catch { void reportServiceFailure(client,user.id,'calendar_save'); if (alive.current) setError('No se pudo guardar. Tus datos anteriores y el borrador se conservan. Reintenta o vuelve a iniciar sesión.'); return false }
    finally { lock.current = false; onBusy(false); if (alive.current) setBusy(false) }
  }
  function closeEditor() {
    if (lock.current) return
    const origin = previousFocus.current
    const fallback = taskDraft ? taskCreateButton : createButton
    setDraft(null)
    setTaskDraft(null)
    setDeleting(false)
    requestAnimationFrame(() => {
      if (alive.current) (origin?.isConnected ? origin : fallback.current)?.focus()
    })
  }
  function editEvent(e, origin) {
    if (lock.current) return
    previousFocus.current = origin
    setTaskDraft(null)
    setDraft({ ...e, start_time: timeLabel(e.start_time), end_time: timeLabel(e.end_time), repeat_until: e.repeat_until || '', course_id: e.course_id || '' })
    setDeleting(false)
    setError('')
    setMessage('')
  }
  function editTask(task, origin) {
    if (lock.current) return
    previousFocus.current = origin
    setDraft(null)
    setTaskDraft({ ...task })
    setDeleting(false)
    setError('')
    setMessage('')
  }
  async function saveEvent(e) {
    e.preventDefault(); const issue = validateEvent(draft)
    if (issue) { setError(issue); return }
    if (await write('calendar_events', eventPayload(draft), draft.id)) closeEditor()
  }
  async function saveTask(e) {
    e.preventDefault()
    if (!taskDraft.title.trim() || !civil(taskDraft.due_date)) { setError('Escribe un título y una fecha válida para la tarea.'); return }
    if (await write('calendar_tasks', { title: taskDraft.title.trim(), due_date: taskDraft.due_date, completed: taskDraft.completed || false, course_id: taskDraft.course_id || null }, taskDraft.id)) closeEditor()
  }
  async function remove() {
    const item = draft || taskDraft
    if (await write(draft ? 'calendar_events' : 'calendar_tasks', null, item.id, true)) closeEditor()
  }
  function navigate(direction) {
    if (view === 'month') { const date = civil(day.slice(0, 8) + '01'); date.setUTCMonth(date.getUTCMonth() + direction); setDay(date.toISOString().slice(0, 10)) }
    else setDay(addDays(day, direction * (view === 'week' ? 7 : 1)))
  }
  const today = todayLima(), week = monday(day), days = ['day', 'agenda'].includes(view) ? [day] : Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const visible = days.flatMap(d => eventsOn(events, d, hidden)), timed = visible.filter(e => e.start_time && e.end_time)
  const firstHour = Math.min(7, ...timed.map(e => Math.floor(minutes(e.start_time) / 60))), lastHour = Math.max(20, ...timed.map(e => Math.ceil(minutes(e.end_time) / 60)))
  const selected = eventsOn(events, day, hidden)
  const listedTasks = allTaskDates
    ? [...tasks].sort((a, b) => a.due_date.localeCompare(b.due_date))
    : tasks.filter(task => task.due_date === day)
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
  const nextCandidates = events.filter(e => e.event_type === 'clase' && e.start_time).map(e => {
    let start = e.date || e.start_date
    if (!civil(start)) return null
    if (e.repeat_rule === 'weekly' && start < today) { const distance = Math.ceil((civil(today) - civil(start)) / 86400000 / 7); start = addDays(start, distance * 7) }
    if (e.repeat_rule !== 'weekly' && start < today && e.end_date >= today) start = today
    if (start === today && e.start_time.slice(0, 5) <= clock) start = e.repeat_rule === 'weekly' ? addDays(start, 7) : e.end_date > today ? addDays(start, 1) : start
    return start >= today && (start > today || e.start_time.slice(0, 5) > clock) && (e.repeat_rule === 'weekly' || !e.end_date || start <= e.end_date) && (!e.repeat_until || start <= e.repeat_until) ? { ...e, occurrence: start } : null
  }).filter(Boolean).sort((a, b) => a.occurrence.localeCompare(b.occurrence) || a.start_time.localeCompare(b.start_time))
  const next = nextCandidates[0]
  const heading = view === 'week' ? `${labelDate(week, { day: 'numeric', month: 'short' })} – ${labelDate(addDays(week, 6), { day: 'numeric', month: 'short', year: 'numeric' })}` : labelDate(day, ['day', 'agenda'].includes(view) ? { weekday: 'long', day: 'numeric', month: 'long' } : { month: 'long', year: 'numeric' })
  const span = e => e.start_time ? `${timeLabel(e.start_time)} – ${timeLabel(e.end_time)}` : 'Todo el día'
  const set = (name, value) => setDraft(previous => ({ ...previous, [name]: value }))
  if (state === 'loading') return <section className="blk sc" role="status" aria-busy="true"><h2 className="bt">Cargando tu calendario…</h2><p>Consultando tus eventos, horarios y tareas.</p></section>
  if (state === 'error') return <section className="blk sc"><h2 className="bt">Calendario no disponible</h2><p role="alert">{error}</p><button className="h-btn primary" onClick={load}>Reintentar</button></section>
  return <div className={`sc sc-view-${view}${draft || taskDraft ? ' sc-editing' : ''}`} onKeyDown={e => { if (e.key === 'Escape' && (draft || taskDraft) && !busy) { e.stopPropagation(); closeEditor() } }}>
    <div className="sc-status" aria-live="polite">{busy ? 'Guardando…' : message}</div>{error && <p className="sc-error" role="alert">{error}</p>}
    <div className="sc-tool-strip">
      <ExcelScheduleImport client={client} user={user} events={events} disabled={busy} onBusy={value => { lock.current = value; setBusy(value); onBusy(value) }} onSaved={saved => setEvents(old => [...old.filter(t => !saved.some(s => s.id === t.id)), ...saved])}/>
      <TextToTasks client={client} user={user} courses={courses} disabled={busy} onBusy={value => { lock.current = value; setBusy(value); onBusy(value) }} onSaved={saved => setTasks(old => [...old.filter(t => !saved.some(s => s.id === t.id)), ...saved])}/>
    </div>
    <div className="cw"><section className="blk"><div className="ch"><div className="nv"><button className="hb" aria-label="Período anterior" onClick={() => navigate(-1)}><Icon name="left"/></button><h2 className="cl">{heading}</h2><button className="hb" aria-label="Período siguiente" onClick={() => navigate(1)}><Icon name="right"/></button></div><button className="tdb" onClick={() => setDay(today)}>Hoy</button><div className="seg" role="group" aria-label="Vista del calendario">{[['agenda', 'Agenda'], ['day', 'Día'], ['week', 'Semana'], ['month', 'Mes']].map(([id, label]) => <button key={id} className={view === id ? 'on' : ''} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}</div><button className="mk" ref={createButton} disabled={busy} onClick={e => editEvent(blank(day), e.currentTarget)}><Icon name="plus"/>Crear evento</button></div>
      <div className="sc-datebar"><p className="sc-zone">Hora de Lima · UTC−5</p><label>Ir a fecha<input type="date" value={day} onChange={e => { if (civil(e.target.value)) setDay(e.target.value) }}/></label></div>
      {view === 'agenda' ? null : view === 'month' ? <div className="wkw"><div className="mg">{DAYS.map(d => <em key={d}>{d}</em>)}{monthDays(day).map(d => { const list = eventsOn(events, d, hidden); return <button key={d} className={`mc${d.slice(0, 7) !== day.slice(0, 7) ? ' out' : ''}${d === today ? ' tdy' : ''}`} aria-label={labelDate(d, { day: 'numeric', month: 'long' }) + `, ${list.length} eventos`} onClick={() => { setDay(d); setView('day') }}><b>{civil(d).getUTCDate()}</b>{list.slice(0, 2).map(e => <span key={e.id} className={`mt y-${e.event_type}`}>{e.title}</span>)}{list.length > 2 && <small>+{list.length - 2} más</small>}</button> })}</div></div> : <div className="wkw" tabIndex="0" role="region" aria-label={view === 'week' ? 'Horario semanal; desliza horizontalmente para ver todos los días' : 'Horario del día'}><div className="wk" style={{ '--n': days.length }}><div className="wh"><span/>{days.map(d => <button key={d} className={`dhd${d === today ? ' tdy' : ''}${d === day ? ' sl' : ''}`} aria-label={labelDate(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => setDay(d)}><small>{DAYS[(civil(d).getUTCDay() + 6) % 7]}</small><b>{civil(d).getUTCDate()}</b></button>)}</div><div className="sc-allday" style={{ '--n': days.length }}><span>Todo el día</span>{days.map(d => <div key={d}>{eventsOn(events, d, hidden).filter(e => !e.start_time).map(e => <button key={e.id} disabled={busy} onClick={event => editEvent(e, event.currentTarget)}>{e.title}</button>)}</div>)}</div><div className="wb" style={{ height: (lastHour - firstHour) * 60 * CALENDAR_PIXELS_PER_MINUTE }}><div className="hr">{Array.from({ length: lastHour - firstHour }, (_, i) => <span key={i} style={{ top: i * 60 * CALENDAR_PIXELS_PER_MINUTE }}>{String(firstHour + i).padStart(2, '0')}:00</span>)}</div>{days.map(d => <div className="dc" key={d}>{<TimedDay events={eventsOn(events, d, hidden)} firstHour={firstHour} busy={busy} onEdit={editEvent} span={span}/>}</div>)}</div></div></div>}
      <section className="sc-agenda" aria-label="Agenda del día"><h3>{labelDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>{!selected.length ? <p>Sin eventos para este día{hidden.size ? ' con los filtros actuales' : ''}.</p> : selected.map(e => <button key={e.id} className="sc-agenda-row" disabled={busy} onClick={event => editEvent(e, event.currentTarget)}><span><b>{e.title}</b><small>{span(e)}{e.location ? ` · ${e.location}` : ''}{e.repeat_rule === 'weekly' ? ' · Cada semana' : ''}</small>{e.description && <span>{e.description}</span>}</span><Icon name="edit"/></button>)}{!events.length && <p>Agrega tu primera clase, entrega o actividad con «Crear evento».</p>}</section>
    </section><aside className="cside">
      {(draft || taskDraft) ? <section className="blk sc-editor" ref={editor} aria-label={draft ? 'Editar evento' : 'Editar tarea'}><h2>{draft ? draft.id ? 'Editar evento' : 'Nuevo evento' : taskDraft.id ? 'Editar tarea' : 'Nueva tarea'}</h2><form onSubmit={draft ? saveEvent : saveTask}><fieldset disabled={busy}>
        <label>Título<input required maxLength="160" value={(draft || taskDraft).title} onChange={e => draft ? set('title', e.target.value) : setTaskDraft({ ...taskDraft, title: e.target.value })}/></label>
        {draft ? <><label>Tipo<select aria-label="Tipo" value={draft.event_type || 'personal'} onChange={e => set('event_type', e.target.value)}>{EVENT_TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Curso (opcional)<select aria-label="Curso (opcional)" value={draft.course_id} onChange={e => set('course_id', e.target.value)}><option value="">Sin curso</option>{courses.map(c => <option key={c.id} value={c.id}>{c.n}</option>)}</select></label><label>Fecha inicial<input type="date" required value={draft.date || draft.start_date || ''} onChange={e => { setDraft({ ...draft, date: e.target.value, start_date: draft.start_date ? e.target.value : null }) }}/></label><label>Fecha final (opcional)<input type="date" min={draft.date || draft.start_date} value={draft.end_date || ''} onChange={e => set('end_date', e.target.value || null)}/></label><label className="sc-check"><input type="checkbox" checked={!draft.start_time} onChange={e => setDraft({ ...draft, start_time: e.target.checked ? '' : '08:00', end_time: e.target.checked ? '' : '09:00' })}/>Todo el día</label>{draft.start_time && <div className="sc-time"><label>Inicio<input type="time" required value={draft.start_time} onChange={e => set('start_time', e.target.value)}/></label><label>Fin<input type="time" required value={draft.end_time} onChange={e => set('end_time', e.target.value)}/></label></div>}<label>Repetición<select aria-label="Repetición" value={draft.repeat_rule || 'none'} onChange={e => set('repeat_rule', e.target.value)}><option value="none">No repetir</option><option value="weekly">Cada semana</option></select></label>{draft.repeat_rule === 'weekly' && <label>Repetir hasta (opcional)<input type="date" min={draft.date || draft.start_date} value={draft.repeat_until} onChange={e => set('repeat_until', e.target.value)}/></label>}<label>Lugar (opcional)<input maxLength="160" value={draft.location || ''} onChange={e => set('location', e.target.value)}/></label><label>Descripción (opcional)<textarea maxLength="2000" rows="3" value={draft.description || ''} onChange={e => set('description', e.target.value)}/></label>{draft.repeat_rule === 'weekly' && <p>Editar o eliminar afectará a toda la serie semanal.</p>}</> : <label>Fecha<input type="date" required value={taskDraft.due_date} onChange={e => setTaskDraft({ ...taskDraft, due_date: e.target.value })}/></label>}
        {error && <p role="alert">{error}</p>}<div className="sc-actions"><button className="mk" type="submit">{busy ? 'Guardando…' : 'Guardar'}</button><button className="h-btn" type="button" onClick={closeEditor}>Cancelar</button></div>{(draft || taskDraft).id && <button className="h-btn" type="button" onClick={() => setDeleting(true)}><Icon name="trash"/>Eliminar {draft ? 'evento' : 'tarea'}</button>}
        {deleting && <div className="sc-confirm" role="group" aria-label="Confirmar eliminación"><p>¿Eliminar {draft?.repeat_rule === 'weekly' ? 'toda esta serie semanal' : 'este registro'} de tu cuenta?</p><button className="mk" type="button" onClick={remove}>Confirmar eliminación</button><button className="h-btn" type="button" onClick={() => setDeleting(false)}>Conservar</button></div>}
      </fieldset></form></section> : null}
      <section className="blk sc-task-panel" aria-labelledby="sc-task-heading">
        <div className="sc-task-heading">
          <h2 className="bt" id="sc-task-heading">{allTaskDates ? 'Tareas por fecha' : 'Tareas del día'}</h2>
          <label className="sc-task-range">
            <input type="checkbox" checked={allTaskDates} onChange={e => setAllTaskDates(e.target.checked)}/>
            Todas las fechas
          </label>
        </div>
        {!listedTasks.length ? <p>{allTaskDates ? 'Sin tareas registradas.' : 'Sin tareas para este día.'}</p> :
          <ul className="sc-task-list">{listedTasks.map(t => <li className="sc-task" key={t.id}>
            <button className={`ck${t.completed ? ' sc-done' : ''}`} role="checkbox" aria-checked={t.completed} aria-label={`Completar ${t.title}`} disabled={busy} onClick={() => write('calendar_tasks', { completed: !t.completed }, t.id)}>{t.completed && <Icon name="check"/>}</button>
            <span>
              <span className={t.completed ? 'sc-crossed' : ''}>{t.title}</span>
              {allTaskDates && <time dateTime={t.due_date}>{labelDate(t.due_date, { day: 'numeric', month: 'short', year: 'numeric' })}</time>}
            </span>
            <button className="hb" disabled={busy} aria-label={`Editar tarea ${t.title}`} onClick={e => editTask(t, e.currentTarget)}><Icon name="edit"/></button>
          </li>)}</ul>}
        <button className="h-btn" ref={taskCreateButton} disabled={busy} onClick={e => editTask({ title: '', due_date: day, completed: false }, e.currentTarget)}><Icon name="plus"/>Añadir tarea</button>
      </section>
      {!draft && !taskDraft && <><section className="blk"><h2 className="bt"><Icon name="cal"/>{labelDate(day, { month: 'long', year: 'numeric' })}</h2><div className="cg mini">{DAYS.map((d, i) => <b key={d + i}>{d.slice(0, 1)}</b>)}{monthDays(day).map(d => <button key={d} aria-label={labelDate(d, { day: 'numeric', month: 'long' })} aria-pressed={d === day} className={`${d.slice(0, 7) !== day.slice(0, 7) ? 'out ' : ''}${d === today ? 'tdy ' : ''}${d === day ? 'sl' : ''}`} onClick={() => setDay(d)}>{civil(d).getUTCDate()}{eventsOn(events, d).length > 0 && <u/>}</button>)}</div></section><section className="blk hl rem"><small>Próxima clase</small>{next ? <><div className="rtn">{next.title}</div><div className="rme">{labelDate(next.occurrence, { weekday: 'long', day: 'numeric', month: 'short' })} · {span(next)}</div>{next.location && <p>{next.location}</p>}</> : <p>Sin clases próximas registradas.</p>}</section><section className="blk"><h2 className="bt">Filtros</h2>{EVENT_TYPES.map(([id, label]) => <button key={id} className={`fl${hidden.has(id) ? '' : ' on'}`} role="checkbox" aria-checked={!hidden.has(id)} onClick={() => setHidden(previous => { const next = new Set(previous); next.has(id) ? next.delete(id) : next.add(id); return next })}><span className="ck">{!hidden.has(id) && <Icon name="check"/>}</span>{label}</button>)}</section></>}
      <p className="sc-private">Tu calendario y tus tareas son privados.</p>
    </aside></div>
    <CalendarPrevention events={events} tasks={tasks} draft={draft}/>
  </div>
}
export function mountOfficialCalendar(container, props) { const root = createRoot(container); root.render(<OfficialCalendar {...props}/>); return () => root.unmount() }

