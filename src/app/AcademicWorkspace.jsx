import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
// Keep the stylesheet order shared by the academic tools.
import '../features/assistant/StudyAdvisor.css'
import './AcademicWorkspace.css'
import '../shared/styles/OfficialSurfaces.css'
import '../features/resources/ResourceDirectory.css'
import { buildMalla, validPlan, enrolledIds } from '../core/academic/curriculumGraph.js'

function AcademicWorkspace({ tool, View, client, user, career, preferences = {}, statuses = {}, done, plan, onClose, onPlan, onBusy }) {
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), lock = useRef(false), currentPlan = useRef(plan)
  const [savedPlan, setSavedPlan] = useState(plan)
  async function savePlan(courses) {
    if (lock.current) return
    lock.current = true; setBusy(true); onBusy(true); setMessage('')
    try {
      const verified = await client.auth.getUser()
      if (verified.error || verified.data.user?.id !== user.id) throw new Error('session')
      let ids = [...validPlan(buildMalla(career), new Set([...currentPlan.current, ...courses]), new Set(done), statuses)]
      const { data, error } = await client.rpc('save_academic_plan', { p_plan: ids })
      if (error) throw error
      ids = data.plan
      currentPlan.current = ids; setSavedPlan(ids); onPlan(ids); setMessage('Primer ciclo de la proyección guardado en tu plan.'); return true
    } catch { setMessage('No se pudo guardar. Tu plan anterior se conserva; reintenta.'); return false }
    finally { lock.current = false; setBusy(false); onBusy(false) }
  }
  const close = () => { if (!lock.current) onClose() }

  let content
  if (tool === 'Asesor IA') {
    const planCourses = career.cursos
      .filter(course => plan.includes(course.id) && !done.includes(course.id) && statuses[course.id]?.status !== 'matriculado')
      .map(course => ({
        id: course.id,
        name: course.n,
        credits: course.cr,
        prerequisites: course.r.map(id => ({
          id,
          name: career.cursos.find(prerequisite => prerequisite.id === id)?.n || id,
          completed: done.includes(id),
        })),
        requirementNote: course.requirementNote || '',
        requiredCompletedCredits: course.rc || 0,
      }))
    content = <View
      key={user.id}
      userId={user.id}
      client={client}
      embedded="web"
      careerId={career.key}
      careerVersion={career.version}
      enrolledCourseIds={[...enrolledIds(statuses)]}
      currentSemester={preferences.semester}
      completedCredits={career.cursos.filter(course => done.includes(course.id)).reduce((sum, course) => sum + course.cr, 0)}
      careerName={career.nombre}
      planCourses={planCourses}
      onClose={close}
      onConfigure={() => onClose('Mi IA')}
    />
  } else if (tool === 'Brújula IA') {
    content = <>
      <p className="b-status" role="status">{busy ? 'Guardando tu plan…' : message}</p>
      <View
        inProgressIds={[...enrolledIds(statuses)]}
        currentSemester={preferences.semester}
        habitualCredits={preferences.credits}
        courses={career.cursos}
        completedIds={done}
        plan={savedPlan}
        onEditPlan={() => onClose('Mi carrera')}
        onAddFirstSemester={savePlan}
        busy={busy}
      />
    </>
  } else {
    content = <View client={client} user={user} onBusy={onBusy}/>
  }
  return <section className="official-tools">{content}</section>
}
export function mountAcademicWorkspace(container, props) { const root = createRoot(container); root.render(<AcademicWorkspace {...props}/>); return () => root.unmount() }
