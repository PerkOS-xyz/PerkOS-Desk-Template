// Checks desk.json and plugins.lock with the rules PerkOS Runtime applies when it opens a desk.
// No dependencies. Use it as a command (npm run check) or import checkDesk and checkLock.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const PLUGIN_SOURCE = 'https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins'
export const DESK_FORMAT = 1
export const COLUMNS_FORMAT = 2
export const TIERS = ['public', 'account', 'member']
export const TEXT_TARGETS = ['project.name', 'project.goal']
/** A desk's own question fills project.context.<id>: the answer is kept with the project for its team to read. */
export const CONTEXT_PREFIX = 'project.context.'
export const POWER_TARGETS = ['project.access', 'project.allow', 'project.review', 'project.merger', 'project.mergeAfterApproval', 'project.selfRepair', 'project.autoRun']
export const DETECTORS = ['repository', 'checks']
export const SPARKY_GROUPS = ['look', 'decide', 'conflicts', 'too-large', 'rounds', 'checks', 'cancelled', 'waiting', 'running']
export const HOME_CARDS = ['flow', 'problems', 'load', 'open-tasks-by-computer', 'open-tasks', 'pull-requests', 'merges']
const STAGES = ['plan', 'build', 'review', 'approve', 'done']
const QUESTION_KINDS = ['text', 'long-text', 'folder', 'detected', 'seat', 'power']

const ID = /^[a-z][a-z0-9-]{0,39}$/
const LIMITS = { name: 60, description: 300, title: 60, label: 160, help: 300, role: 40, instructions: 8000, projectName: 120, projectGoal: 1000, greeting: 160 }
const MOST = { seats: 8, steps: 6, questions: 10 }

/** Thrown with a sentence a person can read, naming the place in the file. */
export class DeskError extends Error {
  name = 'DeskError'
}

const fail = (where, what) => { throw new DeskError(`${where}: ${what}`) }
const isRecord = value => typeof value === 'object' && value !== null && !Array.isArray(value)

// Characters a person cannot see: control characters, format characters (zero width, direction marks, tags),
// separators that are not a line break, private use, variation selectors and letters that draw nothing.
// Written as numbers and Unicode classes, so this file holds none of them.
const RANGES = [
  [0x00, 0x08], [0x0b, 0x0c], [0x0e, 0x1f], [0x7f, 0x9f],
  [0x034f, 0x034f], [0x115f, 0x1160], [0x17b4, 0x17b5], [0x180b, 0x180f], [0x2800, 0x2800], [0x3164, 0x3164],
  [0xffa0, 0xffa0], [0xfffc, 0xfffc], [0x16fe4, 0x16fe4], [0x1d159, 0x1d159],
  [0xfe00, 0xfe0f], [0xe0100, 0xe01ef],
]
const hex = code => `\\u{${code.toString(16)}}`
const UNSEEN = new RegExp(`[\\p{Cf}\\p{Zl}\\p{Zp}\\p{Co}\\p{Cs}\\p{Cn}${RANGES.map(([from, to]) => (from === to ? hex(from) : `${hex(from)}-${hex(to)}`)).join('')}]`, 'u')

function text(value, where, most, options = {}) {
  if (typeof value !== 'string') return fail(where, 'must be text.')
  if (UNSEEN.test(value)) return fail(where, 'holds characters that cannot be seen.')
  const clean = value.trim()
  if (clean === '' && options.empty !== true) return fail(where, 'cannot be empty.')
  if (clean.length > most) return fail(where, `is longer than ${most} characters.`)
  if (options.lines !== true && /[\r\n]/.test(clean)) return fail(where, 'must be one line.')
  if (/(\r?\n[ \t]*){4,}/.test(clean) || /[^\S\r\n]{40,}/.test(clean)) return fail(where, 'holds a long blank stretch that pushes text out of sight.')
  return clean
}

function id(value, where) {
  if (typeof value !== 'string' || !ID.test(value)) return fail(where, 'must be lower case letters, digits and dashes, starting with a letter, at most 40.')
  return value
}

function whole(value, where) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 1_000_000) return fail(where, 'must be a whole number, 1 or more.')
  return value
}

function oneOf(value, known, where, what) {
  if (typeof value !== 'string') return fail(where, `${what} must be text.`)
  if (!known.includes(value)) return fail(where, `${what} "${value.slice(0, 40)}" is not one PerkOS Runtime knows. Use one of: ${known.join(', ')}.`)
  return value
}

function only(record, allowed, where, why) {
  const extra = Object.keys(record).find(key => !allowed.includes(key))
  if (extra !== undefined) fail(`${where}.${extra}`, why)
}

function readSeat(value, where) {
  if (!isRecord(value)) return fail(where, 'must be a seat.')
  const uses = value.uses
  if (uses !== undefined && (!Array.isArray(uses) || uses.length > 64 ||
    uses.some(use => typeof use !== 'string' || !/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(use) || use.length > 120) ||
    new Set(uses).size !== uses.length)) return fail(`${where}.uses`, 'must list unique capability IDs, such as video.trim.')
  const name = text(value.name, `${where}.name`, LIMITS.name)
  if (name.toLowerCase() === 'sparky') return fail(`${where}.name`, 'cannot be Sparky, who already coordinates every project.')
  const seat = { id: id(value.id, `${where}.id`), role: text(value.role, `${where}.role`, LIMITS.role), name, optional: value.optional === true, uses: Array.isArray(uses) ? uses : [] }
  if (value.instructions !== undefined) text(value.instructions, `${where}.instructions`, LIMITS.instructions, { lines: true })
  return seat
}

function readColumns(value, seats) {
  if (!Array.isArray(value) || (value.length !== 4 && value.length !== 5)) return fail('columns', 'must list Build, Review, Approve and Done, with optional Plan first.')
  const stages = value.length === 5 ? STAGES : STAGES.slice(1)
  const ids = new Set()
  const labels = new Set()
  const columns = value.map((entry, index) => {
    const where = `columns[${index}]`
    if (!isRecord(entry)) return fail(where, 'must be a column.')
    const kind = oneOf(entry.kind, STAGES, `${where}.kind`, 'The stage')
    if (kind !== stages[index]) return fail(`${where}.kind`, `expected "${stages[index]}" in this position.`)
    const columnId = id(entry.id, `${where}.id`)
    const label = text(entry.label, `${where}.label`, LIMITS.label)
    if (ids.has(columnId)) return fail(`${where}.id`, `"${columnId}" is listed twice.`)
    if (labels.has(label.toLowerCase())) return fail(`${where}.label`, `"${label}" is listed twice.`)
    ids.add(columnId)
    labels.add(label.toLowerCase())
    if (kind === 'approve' || kind === 'done') {
      only(entry, ['id', 'label', 'kind'], where, 'this stage has a fixed owner.')
      return { kind }
    }
    only(entry, ['id', 'label', 'kind', 'seat'], where, 'a column only describes its stage and owner.')
    const seat = id(entry.seat, `${where}.seat`)
    const owner = seats.find(each => each.id === seat)
    if (owner === undefined) return fail(`${where}.seat`, `there is no seat "${seat}" in this desk.`)
    if (owner.optional) return fail(`${where}.seat`, `"${seat}" must be a required seat.`)
    if (kind === 'review' && owner.role !== 'reviewer') return fail(`${where}.seat`, 'must have the reviewer role.')
    return { kind, seat }
  })
  if (columns.find(column => column.kind === 'build')?.seat === columns.find(column => column.kind === 'review')?.seat) return fail('columns', 'Build and Review must use different seats.')
}

/** @returns the target a question fills, as the app counts it. */
function readQuestion(value, where, seats) {
  if (!isRecord(value)) return fail(where, 'must be a question.')
  const questionId = id(value.id, `${where}.id`)
  const kind = oneOf(value.kind, QUESTION_KINDS, `${where}.kind`, 'The kind of question')
  if (kind === 'power') {
    only(value, ['id', 'kind', 'asks'], where, 'a desk cannot word or answer a question about what the team may do. The app asks it in its own words.')
    return { id: questionId, target: oneOf(value.asks, POWER_TARGETS, `${where}.asks`, 'The setting') }
  }
  if (kind === 'detected') {
    only(value, ['id', 'kind', 'shows'], where, 'a question that shows what the app found takes nothing else.')
    return { id: questionId, target: `shows ${oneOf(value.shows, DETECTORS, `${where}.shows`, 'What to show')}` }
  }
  if (kind === 'seat') {
    only(value, ['id', 'kind', 'seat'], where, 'a seat question names its seat and nothing else.')
    const seat = id(value.seat, `${where}.seat`)
    if (!seats.some(each => each.id === seat)) return fail(`${where}.seat`, `there is no seat "${seat}" in this desk.`)
    return { id: questionId, target: `seat ${seat}` }
  }
  text(value.label, `${where}.label`, LIMITS.label)
  if (value.help !== undefined) text(value.help, `${where}.help`, LIMITS.help)
  if (kind === 'folder') {
    only(value, ['id', 'kind', 'fills', 'label', 'help', 'required'], where, 'a desk cannot name a folder or say more about a folder question than its words.')
    if (value.fills !== 'project.folder') return fail(`${where}.fills`, 'a folder question fills the project\'s folder.')
    return { id: questionId, target: 'project.folder' }
  }
  only(value, ['id', 'kind', 'fills', 'label', 'help', 'required', 'default', 'from'], where, 'is not something a written question takes.')
  const own = typeof value.fills === 'string' && value.fills.startsWith(CONTEXT_PREFIX) && ID.test(value.fills.slice(CONTEXT_PREFIX.length))
  const fills = own ? value.fills : oneOf(value.fills, [...TEXT_TARGETS, `${CONTEXT_PREFIX}<id>`], `${where}.fills`, 'What the answer fills')
  if (value.from !== undefined && (value.from !== 'repository-name' || fills !== 'project.name')) return fail(`${where}.from`, 'only the project\'s name can be proposed from the repository\'s name.')
  if (value.default !== undefined) text(value.default, `${where}.default`, fills === 'project.name' ? LIMITS.projectName : LIMITS.projectGoal, { lines: fills === 'project.goal' })
  return { id: questionId, target: fills }
}

function readSparky(value) {
  if (!isRecord(value)) return fail('sparky', 'must be an object with a greeting and the groups of decisions.')
  only(value, ['greeting', 'groups'], 'sparky', 'a desk says only how Sparky greets and which decisions its work has. It cannot give Sparky instructions, tools or settings.')
  if (value.greeting !== undefined) text(value.greeting, 'sparky.greeting', LIMITS.greeting)
  if (value.groups !== undefined) {
    const groups = value.groups
    if (!Array.isArray(groups) || groups.length === 0 || groups.length > SPARKY_GROUPS.length) return fail('sparky.groups', `lists 1 to ${SPARKY_GROUPS.length} groups of decisions. Leave groups out to show every group.`)
    const read = groups.map((group, index) => oneOf(group, SPARKY_GROUPS, `sparky.groups[${index}]`, 'The group'))
    const twice = read.find((group, index) => read.indexOf(group) !== index)
    if (twice !== undefined) return fail('sparky.groups', `"${twice}" is listed twice.`)
  }
}

function readHome(value) {
  if (!Array.isArray(value) || value.length > HOME_CARDS.length) return fail('home', 'must list the cards to show.')
  const cards = value.map((card, index) => oneOf(card, HOME_CARDS, `home[${index}]`, 'The card'))
  if (new Set(cards).size !== cards.length) return fail('home', 'lists a card twice.')
}

/**
 * Check a parsed desk file the way PerkOS Runtime reads it.
 * @param {unknown} value - the parsed desk.json.
 * @returns {{ id: string, version: number, seats: { id: string, uses: string[] }[] }} what the release check needs.
 * @throws {DeskError} with a sentence naming the place in the file.
 */
export function checkDesk(value) {
  if (!isRecord(value)) return fail('The desk', 'must be a JSON object.')
  const format = whole(value.format, 'format')
  if (format > COLUMNS_FORMAT) return fail('format', `PerkOS Runtime reads desk formats up to ${COLUMNS_FORMAT}.`)
  if (value.columns !== undefined && format < COLUMNS_FORMAT) return fail('columns', `requires desk format ${COLUMNS_FORMAT}.`)
  if (!Array.isArray(value.seats) || value.seats.length === 0 || value.seats.length > MOST.seats) return fail('seats', `a desk has 1 to ${MOST.seats} seats.`)
  const seats = value.seats.map((seat, index) => readSeat(seat, `seats[${index}]`))
  const twice = seats.find((seat, index) => seats.findIndex(each => each.id === seat.id) !== index)
  if (twice !== undefined) return fail('seats', `two seats are called "${twice.id}".`)
  if (!Array.isArray(value.steps) || value.steps.length === 0 || value.steps.length > MOST.steps) return fail('steps', `a desk has 1 to ${MOST.steps} steps.`)
  const steps = value.steps.map((step, index) => {
    const where = `steps[${index}]`
    if (!isRecord(step)) return fail(where, 'must be a step.')
    if (!Array.isArray(step.questions) || step.questions.length === 0 || step.questions.length > MOST.questions) return fail(`${where}.questions`, `a step has 1 to ${MOST.questions} questions.`)
    const stepId = id(step.id, `${where}.id`)
    text(step.title, `${where}.title`, LIMITS.title)
    return { id: stepId, questions: step.questions.map((question, at) => readQuestion(question, `${where}.questions[${at}]`, seats)) }
  })
  const questions = steps.flatMap(step => step.questions)
  const ids = [...steps.map(step => step.id), ...questions.map(question => question.id)]
  const repeated = ids.find((each, index) => ids.indexOf(each) !== index)
  if (repeated !== undefined) return fail('steps', `two steps or questions are called "${repeated}".`)
  const targets = questions.map(question => question.target)
  const doubled = targets.find((each, index) => targets.indexOf(each) !== index)
  if (doubled !== undefined) return fail('steps', `"${doubled}" is asked twice.`)
  if (!targets.includes('project.name')) return fail('steps', 'one question must ask the project\'s name.')
  const unasked = seats.find(seat => !targets.includes(`seat ${seat.id}`))
  if (unasked !== undefined) return fail('steps', `the seat "${unasked.id}" has no question, so the person would never see it.`)
  // PerkOS Runtime adds these two when it installs a release: a desk repository never writes them.
  if (value.release !== undefined) return fail('release', 'is added by PerkOS Runtime from the published tag. Leave it out of desk.json.')
  if (value.pluginsLock !== undefined) return fail('pluginsLock', 'is read from plugins.lock. Leave it out of desk.json.')
  // A theme needs the theme checks, which live in the theme template repository.
  if (value.theme !== undefined) return fail('theme', 'this check cannot verify a theme. Publish it from a theme repository.')
  const deskId = id(value.id, 'id')
  const version = whole(value.version, 'version')
  oneOf(value.tier, TIERS, 'tier', 'The tier')
  text(value.name, 'name', LIMITS.name)
  text(value.description, 'description', LIMITS.description, { empty: true })
  if (value.columns !== undefined) readColumns(value.columns, seats)
  if (value.home !== undefined) readHome(value.home)
  if (value.sparky !== undefined) readSparky(value.sparky)
  return { id: deskId, version, seats: seats.map(seat => ({ id: seat.id, uses: seat.uses })) }
}

const INTEGER = '(?:0|[1-9][0-9]*)'
const PRERELEASE = `(?:${INTEGER}|[0-9]*[A-Za-z-][0-9A-Za-z-]*)`
const EXACT_VERSION = new RegExp(`^${INTEGER}\\.${INTEGER}\\.${INTEGER}(?:-${PRERELEASE}(?:\\.${PRERELEASE})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`)
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Check the text of plugins.lock the way PerkOS Runtime reads it.
 * @param {string} json - the file's text.
 * @param {{ release?: boolean, uses?: boolean }} [options] - release: every pin needs its archive checksum;
 *   uses: a seat of the desk uses a plugin capability, so the lock must pin at least one plugin.
 * @returns {Record<string, string | { version: string, sha256: string }>} the pins.
 * @throws {DeskError} with a sentence naming the place in the file.
 */
export function checkLock(json, options = {}) {
  if (typeof json !== 'string' || json.length > 65_536) return fail('plugins.lock', 'must be JSON text of at most 65,536 characters.')
  let lock
  try { lock = JSON.parse(json) } catch { return fail('plugins.lock', 'must be valid JSON.') }
  if (!isRecord(lock)) return fail('plugins.lock', 'must be a JSON object.')
  if (lock.source !== PLUGIN_SOURCE) return fail('plugins.lock source', `must be ${PLUGIN_SOURCE}.`)
  if (!isRecord(lock.plugins)) return fail('plugins.lock plugins', 'must be an object keyed by plugin ID.')
  // JSON.parse keeps only the last of two equal keys, so look for repeats in the text itself.
  const scopes = []
  for (const [token, separator] of json.matchAll(/"(?:[^"\\]|\\[\s\S])*"(\s*:)?|[{}]/g)) {
    if (token === '{') scopes.push(new Set())
    else if (token === '}') scopes.pop()
    else if (separator) {
      const key = JSON.parse(token.slice(0, -separator.length))
      const keys = scopes.at(-1)
      if (keys.has(key)) return fail('plugins.lock', `the key ${JSON.stringify(key)} is written twice.`)
      keys.add(key)
    }
  }
  const pins = Object.entries(lock.plugins)
  for (const [plugin, pin] of pins) {
    const where = `plugins.lock plugins.${plugin}`
    if (!SLUG.test(plugin)) return fail(where, 'the plugin ID must be lower case words joined by dashes.')
    const version = typeof pin === 'string' ? pin : isRecord(pin) ? pin.version : undefined
    if (typeof version !== 'string' || version.trim() !== version || !EXACT_VERSION.test(version)) return fail(where, 'must pin an exact version, such as 1.2.0.')
    if (typeof pin !== 'string' && (typeof pin.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(pin.sha256))) return fail(`${where}.sha256`, 'must be the 64 lower case hexadecimal characters of the archive checksum.')
  }
  if (options.uses === true && pins.length === 0) return fail('plugins.lock', 'a seat uses a plugin capability, so the lock must pin the plugin that gives it.')
  if (options.release === true) {
    const pending = pins.filter(([, pin]) => typeof pin === 'string').map(([plugin, version]) => `${plugin}@${version}`)
    if (pending.length > 0) return fail('plugins.lock', `these pins have no checksum yet: ${pending.join(', ')}. PerkOS Runtime only downloads a plugin whose checksum is pinned.`)
  }
  return lock.plugins
}

/**
 * Check the repository's desk.json and plugins.lock.
 * @param {string} root - the repository folder.
 * @param {{ release?: boolean }} [options] - release: also require what a published version needs.
 * @returns {Promise<{ id: string, version: number }>} the desk's id and version.
 */
export async function checkRepository(root, options = {}) {
  let parsed
  try { parsed = JSON.parse(await readFile(`${root}/desk.json`, 'utf8')) } catch (error) {
    return fail('desk.json', error instanceof SyntaxError ? 'must be valid JSON.' : 'could not be read.')
  }
  const desk = checkDesk(parsed)
  if (options.release === true && parsed.tier !== 'public') fail('tier', 'a desk released from a public repository is public.')
  let lock
  try { lock = await readFile(`${root}/plugins.lock`, 'utf8') } catch { return fail('plugins.lock', 'could not be read.') }
  checkLock(lock, { release: options.release === true, uses: desk.seats.some(seat => seat.uses.length > 0) })
  return { id: desk.id, version: desk.version }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const release = process.argv.includes('--release')
  try {
    const desk = await checkRepository(fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''), { release })
    console.log(`desk.json and plugins.lock are valid: desk "${desk.id}", version ${desk.version}.`)
  } catch (error) {
    console.error(error instanceof DeskError ? error.message : error)
    process.exitCode = 1
  }
}
