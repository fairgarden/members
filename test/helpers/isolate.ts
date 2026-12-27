import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll } from 'vitest'
import { setAhead } from './clock.ts'

/**
 * Run before every test file, on the day it is to be on: should anything reach for the embedded
 * database without a test database set up — a config read too early, say —
 * it starts an empty one of its own in a temporary directory, never the
 * development database in .data/members. Whatever else a test file puts in a
 * temporary directory is in there with it, and gone when the file is done.
 */
if (process.env.TEST_NOW) setAhead(Date.parse(process.env.TEST_NOW) - Date.now())

const temporary = tmpdir()
const dir = mkdtempSync(path.join(temporary, 'fg-members-test-'))
process.env.TMPDIR = dir
process.env.FG_MEMBERS_DATA_DIR = dir
process.env.FG_MEMBERS_EMBEDDED_DATABASE_PORT = String(56000 + (process.pid % 1000))

afterAll(() => {
  process.env.TMPDIR = temporary
  rmSync(dir, { recursive: true, force: true })
})
