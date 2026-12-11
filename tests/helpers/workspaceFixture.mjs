import { CARRERAS } from '../../src/institutions/esan/carreras.js'

export const workspaceUser = {
  id: '11111111-1111-4111-8111-111111111111', email: 'fixture@example.invalid',
  aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {},
}

export const workspaceAnswer = 'La proyección usa tu malla y distingue los cursos actuales.'

export function workspaceRows(career, now) {
  return {
    profiles: [{ id: workspaceUser.id, carrera: career, institution_id: career === 'pucp-mecatronica' ? null : 'esan', curriculum_version: CARRERAS[career]?.version }],
    progress: [{ done: ['mat0', 'com0', 'calc1', 'prog1', 'fia'], plan: ['calc2'] }],
    grades: [{ course_id: 'calc1', grade: 16 }],
    course_status: career === 'ia' ? [{ course_id: 'fis1', status: 'matriculado' }] : [],
    student_setup: [{ completed_at: new Date(now).toISOString(), preferences: { semester: 4, credits: 16 }, draft: {} }],
  }
}
