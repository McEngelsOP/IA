import { useEffect, useRef, useState } from 'react'

export function UniversitySelect({universities,value,onChange,disabled=false}) {
  return <label>Universidad<select aria-label="Universidad" required value={value} disabled={disabled} onChange={event=>onChange(event.target.value)}>
    <option value="">Selecciona una universidad</option>
    {universities.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}
  </select></label>
}

export function CatalogPublication({client,universities,access,busy,action,feedback}) {
  const [institution,setInstitution]=useState(''), [career,setCareer]=useState('')
  const [versions,setVersions]=useState([]), [loading,setLoading]=useState(false), [loaded,setLoaded]=useState(false)
  const [catalog,setCatalog]=useState(null), [error,setError]=useState(''), [newName,setNewName]=useState('')
  const [refresh,setRefresh]=useState(0), generation=useRef(0), file=useRef(null)
  const choices=universities.filter(u=>u.status==='approved'&&(access.admin||access.scopes.some(s=>s.institution===u.id&&s.scope==='academic')))
  const careers=new Map(versions.map(v=>[v.career_key,v.name||v.career_key]))
  function resetUpload(){
    generation.current++
    setCatalog(null);setError('')
    if(file.current)file.current.value=''
  }
  function selectInstitution(value) {
    resetUpload();setInstitution(value);setCareer('');setVersions([]);setLoaded(false)
  }
  useEffect(()=>{
    if(!institution)return
    let current=true
    setLoading(true);setLoaded(false)
    client.from('curriculum_versions').select('career_key,version,name:catalog->>nombre')
      .eq('institution_id',institution).order('published_at',{ascending:true}).then(({data,error})=>{
        if(!current)return
        setLoading(false)
        if(error){setError('No pudimos cargar las carreras de esta universidad.');return}
        setVersions(data||[]);setLoaded(true)
      })
    return ()=>{current=false}
  },[client,institution,refresh])
  async function readFile(input) {
    const token=++generation.current
    setCatalog(null);setError('')
    try {
      if(!input||input.size>500000)throw Error('Selecciona un archivo JSON de hasta 500 KB.')
      const value=JSON.parse(await input.text())
      if(!value?.key||!value.version||!Array.isArray(value.cursos))throw Error('Faltan la carrera, la versión o los cursos del catálogo.')
      if(value.institutionId!==institution)throw Error('La universidad del archivo debe coincidir con la seleccionada.')
      if(career===':new' ? careers.has(value.key) : value.key!==career)throw Error('La carrera del archivo no coincide con la opción seleccionada.')
      if(versions.some(v=>v.career_key===value.key&&v.version===value.version))throw Error('Esa versión ya está publicada. Usa un identificador nuevo.')
      if(token===generation.current)setCatalog(value)
    }catch(e){if(token===generation.current)setError(e instanceof SyntaxError?'El archivo no contiene JSON válido.':e.message)}
  }
  async function publish(event) {
    event.preventDefault()
    if(!catalog||!loaded)return
    const result=await action('publish_curriculum',{p_catalog:catalog,p_year:null,p_name:null},'Malla publicada.')
    if(result){setCareer(catalog.key);resetUpload();setRefresh(n=>n+1)}
  }
  return <><section className="blk"><h2>Publicar una versión de malla</h2>
    <form onSubmit={publish}>
      <UniversitySelect universities={choices} value={institution} onChange={selectInstitution} disabled={busy}/>
      <label>Carrera<select aria-label="Carrera" required value={career} disabled={busy||!institution||!loaded} onChange={e=>{resetUpload();setCareer(e.target.value)}}>
        <option value="">{loading?'Cargando carreras…':'Selecciona una carrera'}</option>
        {[...careers].map(([key,name])=><option key={key} value={key}>{name}</option>)}
        <option value=":new">Añadir una carrera nueva</option>
      </select></label>
      {career&&<label>Catálogo JSON<input ref={file} type="file" accept=".json,application/json" required disabled={busy||!loaded} onChange={e=>readFile(e.target.files[0])}/></label>}
      {institution&&<small>Identificador de universidad para el archivo · {institution}</small>}
      {catalog&&<p role="status">{catalog.nombre} · V{versions.filter(v=>v.career_key===catalog.key).length+1} · {catalog.cursos.length} cursos</p>}
      {error&&<p role="alert">{error}</p>}
      {institution&&!loaded&&!loading&&<button type="button" className="h-btn" onClick={()=>{setError('');setRefresh(n=>n+1)}}>Reintentar</button>}
      <button className="h-btn primary" disabled={busy||!catalog||!loaded}>Validar y publicar versión</button>
    </form>{feedback('publish_curriculum')}</section>
    {access.admin&&<section className="blk"><h2>Registrar universidad</h2><form onSubmit={async e=>{
      e.preventDefault()
      const result=await action('register_university',{p_name:newName.trim()},'Universidad disponible en el catálogo.')
      if(result){setNewName('');selectInstitution(result.data)}
    }}><label>Nombre de la universidad<input required minLength={2} maxLength={120} value={newName} onChange={e=>setNewName(e.target.value)}/></label>
    <button className="h-btn" disabled={busy||newName.trim().length<2}>Registrar universidad</button></form>{feedback('register_university')}</section>}
  </>
}
