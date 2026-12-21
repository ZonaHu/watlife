// Runs every tools/*_test.mjs in parallel and prints the output of the ones that fail.
import {readdirSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {availableParallelism} from 'node:os'

const queue = readdirSync('tools').filter((f) => f.endsWith('_test.mjs')).sort()
let failed = 0
async function worker() {
  for (let f; (f = queue.shift());) {
    const [error, output] = await new Promise((done) =>
      execFile(process.execPath, ['tools/' + f], {maxBuffer: 1 << 26}, (e, out, err) => done([e, out + err])))
    console.log((error ? 'FAIL ' : 'ok   ') + f)
    if (error) { failed++; console.log(output) }
  }
}
await Promise.all(Array.from({length: Math.max(1, availableParallelism() - 2)}, worker))
process.exitCode = failed ? 1 : 0
