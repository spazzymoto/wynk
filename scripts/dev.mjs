#!/usr/bin/env node
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

const pb = spawn(process.execPath, [path.join(__dirname, 'run-pb.mjs')], {
  cwd: rootDir,
  stdio: 'inherit'
})

const vite = spawn('npx', ['vite'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32'
})

function shutdown() {
  pb.kill('SIGTERM')
  vite.kill('SIGTERM')
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

pb.on('exit', (code) => {
  if (code && code !== 0) {
    vite.kill('SIGTERM')
    process.exit(code)
  }
})

vite.on('exit', (code) => {
  if (code && code !== 0) {
    pb.kill('SIGTERM')
    process.exit(code)
  }
})
