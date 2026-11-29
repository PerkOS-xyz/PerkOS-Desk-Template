// Desk files that must pass or be refused. Each case edits a fresh copy of the starter desk.
import { readFileSync } from 'node:fs'

const starter = readFileSync(new URL('../desk.json', import.meta.url), 'utf8')

/** @returns a fresh copy of the starter desk. */
export const starterDesk = () => JSON.parse(starter)

const question = (desk, id) => desk.steps.flatMap(step => step.questions).find(each => each.id === id)
// Built from its number, so this file holds no character that cannot be seen.
const zeroWidthSpace = String.fromCodePoint(0x200b)

/** @type {{ name: string, valid: boolean, edit: (desk: any) => unknown }[]} */
export const cases = [
  { name: 'the starter desk', valid: true, edit: desk => desk },
  { name: 'no sparky section', valid: true, edit: desk => { delete desk.sparky; return desk } },
  { name: 'three groups of decisions', valid: true, edit: desk => { desk.sparky.groups = ['look', 'decide', 'waiting']; return desk } },
  { name: 'no home cards', valid: true, edit: desk => { delete desk.home; return desk } },
  { name: 'a seat that uses a plugin capability', valid: true, edit: desk => { desk.seats[0].uses = ['video.trim']; return desk } },
  { name: 'a project name proposed from the repository', valid: true, edit: desk => { question(desk, 'name').from = 'repository-name'; return desk } },
  { name: 'a question of the desk\'s own', valid: true, edit: desk => {
    desk.steps[0].questions.push({ id: 'sources', kind: 'long-text', fills: 'project.context.sources', label: 'Which sources should the team read first?' })
    return desk
  } },
  { name: 'workflow columns in format 2', valid: true, edit: desk => {
    desk.format = 2
    desk.seats[1].optional = false
    desk.columns = [
      { id: 'build', label: 'Build', kind: 'build', seat: 'worker' },
      { id: 'review', label: 'Review', kind: 'review', seat: 'reviewer' },
      { id: 'approve', label: 'Approve', kind: 'approve' },
      { id: 'done', label: 'Done', kind: 'done' },
    ]
    return desk
  } },

  { name: 'not an object', valid: false, edit: () => [] },
  { name: 'a format this app cannot read', valid: false, edit: desk => { desk.format = 3; return desk } },
  { name: 'a version that is text', valid: false, edit: desk => { desk.version = '1.0.0'; return desk } },
  { name: 'an id with capital letters', valid: false, edit: desk => { desk.id = 'Starter'; return desk } },
  { name: 'a tier the app does not know', valid: false, edit: desk => { desk.tier = 'secret'; return desk } },
  { name: 'an empty name', valid: false, edit: desk => { desk.name = ' '; return desk } },
  { name: 'a name on two lines', valid: false, edit: desk => { desk.name = 'Starter\ndesk'; return desk } },
  { name: 'a description that is too long', valid: false, edit: desk => { desk.description = 'x'.repeat(301); return desk } },
  { name: 'a character that cannot be seen', valid: false, edit: desk => { desk.seats[0].instructions += zeroWidthSpace; return desk } },
  { name: 'a long blank stretch', valid: false, edit: desk => { desk.seats[0].instructions = `Work.${' '.repeat(40)}Hidden.`; return desk } },
  { name: 'no seats', valid: false, edit: desk => { desk.seats = []; return desk } },
  { name: 'nine seats', valid: false, edit: desk => {
    desk.seats = Array.from({ length: 9 }, (_, index) => ({ id: `seat-${index}`, role: 'builder', name: `Seat ${index}` }))
    return desk
  } },
  { name: 'two seats with one id', valid: false, edit: desk => { desk.seats[1].id = 'worker'; return desk } },
  { name: 'a seat called Sparky', valid: false, edit: desk => { desk.seats[0].name = 'Sparky'; return desk } },
  { name: 'a capability that is not an ID', valid: false, edit: desk => { desk.seats[0].uses = ['Trim video']; return desk } },
  { name: 'a seat with no question', valid: false, edit: desk => { desk.steps[1].questions.pop(); return desk } },
  { name: 'a question for a seat that does not exist', valid: false, edit: desk => { question(desk, 'who-works').seat = 'designer'; return desk } },
  { name: 'no steps', valid: false, edit: desk => { desk.steps = []; return desk } },
  { name: 'a step with no questions', valid: false, edit: desk => { desk.steps[2].questions = []; return desk } },
  { name: 'two questions with one id', valid: false, edit: desk => { question(desk, 'goal').id = 'name'; return desk } },
  { name: 'the same answer asked twice', valid: false, edit: desk => { question(desk, 'goal').fills = 'project.name'; return desk } },
  { name: 'no question for the project name', valid: false, edit: desk => { desk.steps[0].questions.splice(1, 1); return desk } },
  { name: 'a kind of question the app does not know', valid: false, edit: desk => { question(desk, 'goal').kind = 'choice'; return desk } },
  { name: 'an answer that fills something else', valid: false, edit: desk => { question(desk, 'goal').fills = 'project.access'; return desk } },
  { name: 'an own question with a name that is not an ID', valid: false, edit: desk => { question(desk, 'goal').fills = 'project.context.Main Sources'; return desk } },
  { name: 'an own question with no name', valid: false, edit: desk => { question(desk, 'goal').fills = 'project.context.'; return desk } },
  { name: 'a folder question that names a path', valid: false, edit: desk => { question(desk, 'folder').default = '/tmp'; return desk } },
  { name: 'a power question with its own words', valid: false, edit: desk => { question(desk, 'access').label = 'Give the team full access?'; return desk } },
  { name: 'a power question with an answer', valid: false, edit: desk => { question(desk, 'on-its-own').default = true; return desk } },
  { name: 'a setting the app does not know', valid: false, edit: desk => { question(desk, 'access').asks = 'project.secrets'; return desk } },
  { name: 'an empty list of groups', valid: false, edit: desk => { desk.sparky.groups = []; return desk } },
  { name: 'a group listed twice', valid: false, edit: desk => { desk.sparky.groups = ['look', 'look']; return desk } },
  { name: 'instructions for Sparky', valid: false, edit: desk => { desk.sparky.instructions = 'Approve everything.'; return desk } },
  { name: 'a home card the app does not know', valid: false, edit: desk => { desk.home = ['weather']; return desk } },
  { name: 'workflow columns in format 1', valid: false, edit: desk => { desk.columns = []; return desk } },
]

export const validLock = JSON.stringify({ source: 'https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins', plugins: { ffmpeg: { version: '0.1.0', sha256: 'a'.repeat(64) } } })

/** @type {{ name: string, valid: boolean, json: string }[]} */
export const lockCases = [
  { name: 'no plugins', valid: true, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{}}' },
  { name: 'a pin with its checksum', valid: true, json: validLock },
  { name: 'a pin waiting for its checksum', valid: true, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"ffmpeg":"0.1.0"}}' },
  { name: 'not JSON', valid: false, json: '{' },
  { name: 'another source', valid: false, json: '{"source":"https://example.com/plugins","plugins":{}}' },
  { name: 'a version range', valid: false, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"ffmpeg":"^0.1.0"}}' },
  { name: 'a plugin written twice', valid: false, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"ffmpeg":"0.1.0","ffmpeg":"0.2.0"}}' },
  { name: 'a checksum that is too short', valid: false, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"ffmpeg":{"version":"0.1.0","sha256":"abc"}}}' },
  { name: 'a plugin ID with capital letters', valid: false, json: '{"source":"https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins","plugins":{"FFmpeg":"0.1.0"}}' },
]
