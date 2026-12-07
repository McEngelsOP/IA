import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { GRADE_SCALES } from '../../core/academic/grading.js'
import './system.css'
import { CatalogPublication, UniversitySelect } from './CatalogPublication.jsx'
import { Communications } from './Communications.jsx'
const RECOVERY={
 IMMUTABLE_CURRICULUM:'Esta revisión ya está publicada. Usa un identificador de versión nuevo para registrar cambios.',
 CYCLIC_CURRICULUM:'Hay una cadena circular de requisitos. Corrige los requisitos del catálogo y vuelve a cargar el archivo.',
 UNKNOWN_PREREQUISITE:'Un requisito apunta a un curso inexistente o al mismo curso. Revisa sus identificadores y vuelve a cargar el catálogo.',
 INVALID_TOTAL_CREDITS:'El total de créditos no coincide con la suma de los cursos. Corrige el catálogo y vuelve a cargarlo.',
 DUPLICATE_COURSE_ID:'Hay identificadores de curso repetidos. Asigna un identificador único a cada curso y vuelve a cargar el archivo.',
 INVALID_CURRICULUM:'La estructura del catálogo no es válida. Revisa universidad, carrera, revisión y cursos antes de volver a cargarlo.',
 INVALID_COURSE:'Hay un curso con nombre, ciclo, créditos o requisitos inválidos. Corrígelo y vuelve a cargar el catálogo.',
 INVALID_EQUIVALENCES:'Las equivalencias no coinciden con los cursos de ambas versiones. Revisa los identificadores anteriores y nuevos.',
 AMBIGUOUS_EQUIVALENCES:'Dos cursos apuntan al mismo curso nuevo. Revisa las equivalencias para conservar cada registro por separado.',
 GRADE_SCALE_HAS_RECORDS:'La universidad ya tiene notas registradas. Conserva los límites y valores de su escala; un cambio de escala requiere migrar esas notas.',
 INVALID_GRADE_SCALE:'La nota aprobatoria o las reglas de la escala no son válidas. Revisa los valores y vuelve a guardar.',
 FORBIDDEN:'Tu cuenta no tiene permiso para esta acción. Actualiza el panel o solicita la revisión de tu acceso.'
}
function ActionFeedback({name,current,message,error}){return name===current?<div aria-live="polite">{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</div>:null}
export function Administration({ client, user, access, onBusy = () => {} }) {
  const [feedbackFor,setFeedbackFor]=useState('')
  const [data, setData] = useState(null), [reports, setReports] = useState([]), [state, setState] = useState('loading'), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  const [universities,setUniversities]=useState([]), [loadErrors,setLoadErrors]=useState([])
  const pendingLoad=useRef(null), actionLocked=useRef(false)
  const [person, setPerson] = useState(''), [scope, setScope] = useState('support'), [moderatorInstitution, setModeratorInstitution] = useState('')
  const [equivalenceInstitution, setEquivalenceInstitution] = useState(''), [scaleInstitution,setScaleInstitution]=useState('')
  const [scale, setScale] = useState(GRADE_SCALES.twenty)
  const [equivalence, setEquivalence] = useState({ career: '', from: '', to: '', mapping: '{}' })
  const allowed = access?.admin || access?.scopes?.length > 0
  async function load() {
    pendingLoad.current?.abort()
    const controller=new AbortController()
    pendingLoad.current=controller
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])
    setState('loading')
    const requests=[
      ['las universidades', client.from('universities').select('id,name,status').order('name').abortSignal(signal), setUniversities],
      ['los reportes', client.from('incident_reports').select('id,institution_id,category,body,status,created_at').order('created_at',{ascending:false}).limit(100).abortSignal(signal),setReports]
    ]
    if(access.admin)requests.push(['el estado de los servicios',client.rpc('service_dashboard').abortSignal(signal),setData])
    const results=await Promise.allSettled(requests.map(([,query])=>query))
    if(controller.signal.aborted)return
    const failures=[]
    results.forEach((result,index)=>{
      const [section,,save]=requests[index]
      if(result.status==='rejected'||result.value.error){failures.push(section);return}
      save(result.value.data)
    })
    setLoadErrors(failures)
    setState('ready')
  }
  useEffect(() => {
    if(allowed)void load()
    return ()=>pendingLoad.current?.abort()
  }, [user.id])
  async function action(name, args, success) {
    if (busy || actionLocked.current) return
    actionLocked.current=true
    setFeedbackFor(name+(args.p_id?':'+args.p_id:''));setBusy(true); onBusy(true); setError(''); setMessage('')
    try {
      const verified = await client.auth.getUser()
      if (verified.error || verified.data.user?.id !== user.id) throw new Error('session')
      const r = await client.rpc(name, args)
      if (r.error) throw r.error
      setMessage(success); await load(); return {data:r.data}
    } catch (e) { const code=Object.keys(RECOVERY).find(code=>e?.message?.includes(code));setError(code?RECOVERY[code]:e?.code==='23505'?'Esta revisión ya existe. Usa un identificador de versión nuevo.':'No se pudo completar la acción. Tus datos se conservan; revisa los campos y vuelve a intentarlo.') }
    finally { actionLocked.current=false;setBusy(false); onBusy(false) }
  }
  if (!allowed) return <section className="blk"><h2>Administración</h2><p>No tienes permisos de moderación.</p></section>
  const academic = access.admin || access.scopes.some(s => s.scope === 'academic')
  function markSection(event) {
    const section=event.target.closest('.blk')
    if(!section)return
    event.currentTarget.querySelector('[data-selected-section]')?.removeAttribute('data-selected-section')
    section.setAttribute('data-selected-section','')
  }
  return <div className="lyra-system admin-workspace" onFocusCapture={markSection} onClickCapture={markSection}><section className="blk"><h2>Administración de Lyra</h2><p>Permisos: {access.admin ? 'Administrador' : access.scopes.map(s => `${s.institution} · ${s.scope === 'academic' ? 'Mallas' : 'Soporte'}`).join(', ')}</p><button className="h-btn" disabled={busy||state==='loading'} onClick={load}>Actualizar panel</button>{state === 'loading' && <p role="status">Consultando servicios y reportes…</p>}{loadErrors.length>0&&<p role="alert">No pudimos cargar {loadErrors.join(", ")}. Pulsa Actualizar panel para reintentar.</p>}
    {data && <><h3>Servicios de IA · últimas 24 horas</h3><p>Solicitudes al proveedor, incluidos reintentos. Estas cifras no representan tokens ni costo monetario. La última respuesta registrada no confirma disponibilidad en este momento.</p><div className="system-table"><table><thead><tr><th>Proveedor</th><th>Solicitudes / límite diario</th><th>Último estado</th><th>Latencia</th></tr></thead><tbody>{data.providers?.map(p => <tr key={p.provider}><td>{p.provider}<small> · {p.last_model || 'Sin modelo registrado'}</small></td><td>{p.requests_24h} / {p.daily_limit}</td><td>{p.last_status || 'Sin actividad'}{new Date(p.retry_until) > new Date() ? ' · Esperando para reintentar' : ''}</td><td>{p.last_duration_ms == null ? '—' : `${p.last_duration_ms} ms`}</td></tr>)}</tbody></table></div><h3>Fallos registrados · últimos 7 días</h3>{data.errors?.length ? <ul>{data.errors.map(e => <li key={e.code}>{e.code} · {e.total} casos · último {new Date(e.last_at).toLocaleString('es-PE')}</li>)}</ul> : <p>Sin fallos recibidos. Se registran códigos técnicos, sin conversaciones ni texto de errores.</p>}</>}
    </section>{access.admin && <Communications client={client} user={user} disabled={busy} onBusy={value=>{setBusy(value);onBusy(value)}}/>}<section className="blk"><h2>Reportes para atender</h2><p>Se muestran los 100 reportes más recientes dentro de tu permiso.</p>{reports.length ? <ul className="system-list">{reports.map(r => <li key={r.id}><small>{r.institution_id} · {r.category} · {new Date(r.created_at).toLocaleDateString('es-PE')}</small><p>{r.body}</p><label>Estado<select disabled={busy} value={r.status} onChange={e => action('resolve_report', { p_id: r.id, p_status: e.target.value }, 'Estado actualizado.')}><option value="open">Recibido</option><option value="investigating">En revisión</option><option value="resolved">Resuelto</option></select></label><ActionFeedback name={"resolve_report:"+r.id} current={feedbackFor} message={message} error={error}/></li>)}</ul> : <p>No hay reportes disponibles.</p>}</section>
    {academic && <CatalogPublication client={client} universities={universities} access={access} busy={busy} action={action} feedback={name=><ActionFeedback name={name} current={feedbackFor} message={message} error={error}/>}/>}
    {academic && <section className="blk"><h2>Equivalencias entre versiones</h2><p>Registra únicamente equivalencias revisadas. Cada identificador anterior debe corresponder a un solo curso nuevo. Los cursos que conservan su identificador se reconocen automáticamente.</p><form onSubmit={e => { e.preventDefault();setFeedbackFor('set_curriculum_equivalences'); try { const mapping=JSON.parse(equivalence.mapping); if (!mapping || Array.isArray(mapping) || typeof mapping!=='object') throw new Error('shape'); action('set_curriculum_equivalences',{p_institution:equivalenceInstitution,p_career:equivalence.career,p_from:equivalence.from,p_to:equivalence.to,p_mapping:mapping},'Equivalencias registradas. El alumno ya puede volver a comparar y actualizar su malla.') } catch { setError('Escribe un objeto JSON con los identificadores anteriores y nuevos.') } }}><UniversitySelect universities={universities.filter(u=>access.admin||access.scopes.some(s=>s.institution===u.id && s.scope==="academic"))} value={equivalenceInstitution} onChange={setEquivalenceInstitution}/><label>Identificador de carrera<input required value={equivalence.career} onChange={e=>setEquivalence(v=>({...v,career:e.target.value}))}/></label><div className="system-fields"><label>Revisión anterior<input required value={equivalence.from} onChange={e=>setEquivalence(v=>({...v,from:e.target.value}))}/></label><label>Revisión nueva<input required value={equivalence.to} onChange={e=>setEquivalence(v=>({...v,to:e.target.value}))}/></label></div><label>Equivalencias en JSON<textarea required value={equivalence.mapping} onChange={e=>setEquivalence(v=>({...v,mapping:e.target.value}))}/></label><button className="h-btn" disabled={busy}>Validar y guardar equivalencias</button></form><ActionFeedback name="set_curriculum_equivalences" current={feedbackFor} message={message} error={error}/></section>}
    {access.admin && <><section className="blk"><h2>Permisos de moderación</h2><p>Usa el identificador de la cuenta de desarrollo. Los permisos se verifican en el servidor en cada acción.</p><form onSubmit={e => { e.preventDefault(); action('set_moderator', { p_user: person, p_institution: moderatorInstitution, p_scope: scope, p_enabled: true }, 'Permiso asignado.') }}><label>Identificador de cuenta<input required pattern="[0-9a-fA-F-]{36}" value={person} onChange={e => setPerson(e.target.value)}/></label><div className="system-fields"><UniversitySelect universities={universities} value={moderatorInstitution} onChange={setModeratorInstitution}/><label>Permiso<select value={scope} onChange={e => setScope(e.target.value)}><option value="support">Atender reportes</option><option value="academic">Mallas y reportes académicos</option></select></label></div><div className="system-actions"><button className="h-btn" disabled={busy}>Asignar permiso</button><button type="button" className="h-btn" disabled={busy || !moderatorInstitution || !person} onClick={() => action('set_moderator', { p_user: person, p_institution: moderatorInstitution, p_scope: scope, p_enabled: false }, 'Permiso retirado.')}>Retirar permiso</button></div></form><ActionFeedback name="set_moderator" current={feedbackFor} message={message} error={error}/></section>
    <section className="blk"><h2>Escala institucional</h2><p>Las escalas de ejemplo son configurables; seleccionarlas no habilita otra universidad en el registro. Los registros existentes deben ser compatibles con la nueva escala.</p><form onSubmit={e => { e.preventDefault(); action('set_institution_grading', { p_institution: scaleInstitution, p_scale: scale }, 'Reglas guardadas. Los estudiantes las cargarán al volver a abrir Lyra.') }}><UniversitySelect universities={universities} value={scaleInstitution} onChange={setScaleInstitution}/><label>Plantilla<select onChange={e => setScale(structuredClone(GRADE_SCALES[e.target.value]))}><option value="twenty">0–20</option><option value="hundred">0–100 (ejemplo)</option><option value="letters">Letras A, B, C, D, F (ejemplo)</option></select></label><label>Nota aprobatoria en valor numérico<input type="number" step="0.01" min={scale.min} max={scale.max} value={scale.passing} onChange={e => setScale(s => ({ ...s, passing: Number(e.target.value) }))}/></label><label>Promedio<select value={scale.weighting} onChange={e => setScale(s => ({ ...s, weighting: e.target.value }))}><option value="credits">Ponderado por créditos</option><option value="equal">Pesos iguales por curso</option></select></label><button className="h-btn" disabled={busy}>Guardar reglas institucionales</button></form><ActionFeedback name="set_institution_grading" current={feedbackFor} message={message} error={error}/></section></>}
    {!feedbackFor&&error&&<p role="alert">{error}</p>}
  </div>
}
export function mountAdministration(container, props) { const root = createRoot(container); root.render(<Administration {...props}/>); return () => root.unmount() }
