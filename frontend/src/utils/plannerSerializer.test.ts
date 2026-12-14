import { describe, expect, it } from 'vitest'
import en from '../i18n/translations/en'
import es from '../i18n/translations/es'
import fr from '../i18n/translations/fr'
import {
  parsePeerlyPlannerCSV,
  parsePeerlyPlannerJSON,
  PlannerFileError,
  plannerFileErrorCodes,
} from './plannerSerializer'

// The code and the values the import dialog translates
function refusal(read: () => unknown) {
  try {
    read()
  } catch (error) {
    if (error instanceof PlannerFileError) return { code: error.code, params: error.params }
    throw error
  }
  throw new Error('the file was accepted')
}

const plannerFile = (tasks: unknown[]) =>
  JSON.stringify({
    format: 'peerly-planner',
    version: 1,
    purpose: 'backup',
    copyMode: null,
    metadata: {
      title: 'Sprint',
      type: 'Kanban',
      author: 'ada',
      createdAt: '2026-12-01T10:00:00Z',
      exportedAt: '2026-12-02T10:00:00Z',
    },
    tasks,
  })

const task = {
  title: 'Write the README',
  desc: '',
  status: false,
  position: 0,
  column: 'todo',
  owner: 'ada',
  createdAt: '2026-12-01T10:00:00Z',
}

describe('planner file errors', () => {
  it('refuses text that is not JSON', () => {
    expect(refusal(() => parsePeerlyPlannerJSON('{'))).toEqual({ code: 'invalidJson', params: {} })
  })

  it('refuses JSON that is not a Peerly planner', () => {
    expect(refusal(() => parsePeerlyPlannerJSON('{"format":"other"}')).code).toBe('notPeerlyFile')
  })

  it('names the task with a bad due date', () => {
    const file = plannerFile([task, { ...task, dueDate: 'tomorrow' }])
    expect(refusal(() => parsePeerlyPlannerJSON(file))).toEqual({
      code: 'taskInvalidDueDate',
      params: { task: 2 },
    })
  })

  it('accepts a valid planner', () => {
    expect(parsePeerlyPlannerJSON(plannerFile([task])).tasks).toHaveLength(1)
  })

  it('refuses an empty CSV file', () => {
    expect(refusal(() => parsePeerlyPlannerCSV('', 'list.csv')).code).toBe('csvEmpty')
  })

  it('names the missing CSV column', () => {
    const result = refusal(() => parsePeerlyPlannerCSV('title;status\r\nA;false', 'list.csv'))
    expect(result.code).toBe('csvMissingColumn')
    expect(result.params.column).toEqual(expect.any(String))
  })

  it('has a message for every code in every language', () => {
    for (const language of [en, fr, es]) {
      const messages = language.translation.importExport.fileErrors
      for (const code of plannerFileErrorCodes) expect(messages[code]).toEqual(expect.any(String))
    }
  })
})
