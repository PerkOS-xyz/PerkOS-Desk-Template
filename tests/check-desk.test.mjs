import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkDesk, checkLock, checkRepository, DeskError } from '../scripts/check-desk.mjs'
import { cases, lockCases, starterDesk } from './cases.mjs'

for (const { name, valid, edit } of cases) {
  test(`desk: ${name} ${valid ? 'passes' : 'is refused'}`, () => {
    const desk = edit(starterDesk())
    if (valid) checkDesk(desk)
    else assert.throws(() => checkDesk(desk), DeskError)
  })
}

for (const { name, valid, json } of lockCases) {
  test(`lock: ${name} ${valid ? 'passes' : 'is refused'}`, () => {
    if (valid) checkLock(json)
    else assert.throws(() => checkLock(json), DeskError)
  })
}

test('a refusal names the place in the file', () => {
  const desk = starterDesk()
  desk.sparky.groups = []
  assert.throws(() => checkDesk(desk), /^DeskError: sparky\.groups: lists 1 to 9 groups/)
})

test('desk.json leaves out what PerkOS Runtime adds on install', () => {
  for (const [field, value] of [['release', { tag: 'v1.0.0', commit: 'a'.repeat(40) }], ['pluginsLock', '{}']]) {
    const desk = starterDesk()
    desk[field] = value
    assert.throws(() => checkDesk(desk), new RegExp(`^DeskError: ${field}: `))
  }
})

test('a seat that uses a capability needs a pinned plugin', () => {
  const empty = '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{}}'
  checkLock(empty)
  assert.throws(() => checkLock(empty, { uses: true }), /must pin the plugin/)
})

test('a release needs the checksum of every pin', () => {
  const pending = '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"ffmpeg":"0.1.0"}}'
  checkLock(pending)
  assert.throws(() => checkLock(pending, { release: true }), /no checksum yet: ffmpeg@0\.1\.0/)
})

test('this repository is ready to release', async () => {
  const desk = await checkRepository(fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''), { release: true })
  assert.deepEqual(desk, { id: 'starter', version: 1 })
})
