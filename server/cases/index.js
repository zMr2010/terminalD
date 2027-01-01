import {silver} from './silver.js'
import {letter} from './letter.js'
import {job} from './job.js'

export function fileFor({caseId,jobNo}) {
  if (caseId === 'job') return job(jobNo)
  if (caseId === 'letter') return letter
  if (caseId === 'silver') return silver
  throw new Error('Unknown case file')
}
