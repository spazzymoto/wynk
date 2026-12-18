#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const pbBinary = path.join(rootDir, 'pocketbase', process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase')

const hasPockethost = spawnSync('pockethost', ['--version'], { stdio: 'ignore' }).status === 0
const bin = hasPockethost ? 'pockethost' : pbBinary

if (!hasPockethost && !fs.existsSync(pbBinary)) {
  console.error('Neither "pockethost" CLI nor local pocketbase binary found. Run "npm run pb:setup" first.')
  process.exit(1)
}

const httpAddr = process.env.PB_HTTP || '127.0.0.1:8090'
const extraArgs = process.argv.slice(2)

const args = extraArgs.length
  ? extraArgs
  : [
      'serve',
      `--http=${httpAddr}`,
      `--dir=${path.join(rootDir, 'pb_data')}`,
      `--hooksDir=${path.join(rootDir, 'pb_hooks')}`,
      `--migrationsDir=${path.join(rootDir, 'pb_migrations')}`,
      `--publicDir=${path.join(rootDir, 'pb_public')}`
    ]

const child = spawn(bin, args, { stdio: 'inherit' })
child.on('exit', (code) => process.exit(code ?? 0))
