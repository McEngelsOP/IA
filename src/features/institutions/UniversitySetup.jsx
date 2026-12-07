import { useEffect,useState,useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { CurriculumImport } from './CurriculumImport.jsx'
function UniversitySetup(props){
 const {client,profile,onSaved,onBusy}=props
 const [catalogs,setCatalogs]=useState([]),[state,setState]=useState('loading'),[selected,setSelected]=useState(''),[importing,setImporting]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const lock=useRef(false)
 useEffect(()=>{
   let alive=true
   Promise.all([
     client.from('custom_curricula').select('id,career_name').eq('institution_id',profile.institution_id).eq('status','approved').order('career_name').limit(100),
     client.from('curriculum_versions').select('career_key,name:catalog->>nombre').eq('institution_id',profile.institution_id).not('published_at','is',null).order('published_at',{ascending:false})
   ]).then(([shared,official])=>{
     if(!alive)return
     const items=new Map((shared.data||[]).map(v=>[v.id,v]))
     for(const entry of official.data||[])if(!items.has(entry.career_key))items.set(entry.career_key,{id:entry.career_key,career_name:entry.name,published:true})
     setCatalogs([...items.values()]);setState(shared.error||official.error?'error':'ready')
   }).catch(()=>{if(alive)setState('error')})
   return()=>{alive=false}
 },[client,profile.institution_id])
 async function adopt(){if(lock.current||!selected)return;lock.current=true;setBusy(true);onBusy(true);setError('');try{const r=catalogs.find(c=>c.id===selected)?.published ? await client.rpc('adopt_published_career',{p_career:selected}) : await client.rpc('adopt_curriculum',{p_curriculum:selected});if(r.error)throw r.error;onBusy(false);await onSaved()}catch{setError('No pudimos seleccionar la malla. Reintenta.')}finally{lock.current=false;setBusy(false);onBusy(false)}}
 return <div><section className="blk ci"><h2>{profile.university_name}</h2><p>Configura la carrera y la malla de tu universidad para preparar tus siguientes ciclos.</p>{state==='loading'?<p role="status">Consultando las mallas disponibles…</p>:<>{state==='error'&&<p role="alert">No pudimos consultar las mallas compartidas. Puedes añadir tu documento.</p>}{!!catalogs.length&&!importing&&<><label>Malla revisada<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Elige tu carrera y plan</option>{catalogs.map(c=><option value={c.id} key={c.id}>{c.career_name}</option>)}</select></label><button className="h-btn primary" disabled={busy||!selected} onClick={adopt}>Usar esta malla</button><button className="h-btn" disabled={busy} onClick={()=>setImporting(true)}>Mi plan no aparece · Añadir malla</button></>}{!catalogs.length&&<p>Todavía no hay mallas aprobadas para esta universidad. Añade la tuya: podrás usar tu borrador mientras la IA lo valida antes de compartirlo.</p>}</>}{error&&<p role="alert">{error}</p>}</section>{(importing||state!=='loading'&&!catalogs.length)&&<CurriculumImport {...props}/>}</div>
}
export function mountUniversitySetup(container,props){const root=createRoot(container);root.render(<UniversitySetup {...props}/>);return()=>root.unmount()}
