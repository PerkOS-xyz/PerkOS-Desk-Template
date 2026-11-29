// Creates the local tag for a release, only when the repository is ready for it.
// Usage: npm run release -- v1.0.0
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkRepository } from './check-desk.mjs'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()

try {
  const [tag, ...extra] = process.argv.slice(2)
  if (extra.length > 0 || !/^v(?:0|[1-9][0-9]{0,8})\.(?:0|[1-9][0-9]{0,8})\.(?:0|[1-9][0-9]{0,8})$/.test(tag ?? '')) {
    throw new Error('Usage: npm run release -- vX.Y.Z')
  }
  if (git('status', '--porcelain') !== '') throw new Error('Commit or discard your changes first: the tag must point at what is committed.')
  const version = JSON.parse(readFileSync(`${root}/package.json`, 'utf8')).version
  if (`v${version}` !== tag) throw new Error(`package.json says version ${version}. Set it to ${tag.slice(1)} and commit before tagging.`)
  const heading = readFileSync(`${root}/CHANGELOG.md`, 'utf8').split(/\r?\n/).some(line => line.trim() === `## ${version}`)
  if (!heading) throw new Error(`CHANGELOG.md needs a "## ${version}" heading that says what changed.`)
  const desk = await checkRepository(root, { release: true })
  git('tag', '--', tag)
  console.log(`Created ${tag} for desk "${desk.id}", version ${desk.version}. Push the branch and the tag, then publish the release on GitHub.`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
