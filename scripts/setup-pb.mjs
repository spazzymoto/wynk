#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const pbDir = path.join(rootDir, 'pocketbase')
const isWin = process.platform === 'win32'
const binaryName = isWin ? 'pocketbase.exe' : 'pocketbase'
const binaryPath = path.join(pbDir, binaryName)

const version = process.env.PB_VERSION || '0.28.4'

function detectPlatform() {
  const platformMap = {
    linux: 'linux',
    darwin: 'darwin',
    win32: 'windows'
  }
  const archMap = {
    x64: 'amd64',
    arm64: 'arm64'
  }
  const platform = platformMap[process.platform]
  const arch = archMap[process.arch]
  if (!platform || !arch) {
    throw new Error(`Unsupported platform/arch: ${process.platform}/${process.arch}`)
  }
  return { platform, arch }
}

async function main() {
  fs.mkdirSync(pbDir, { recursive: true })
  if (fs.existsSync(binaryPath) && !process.argv.includes('--force')) {
    console.log(`PocketBase binary already exists at ${binaryPath}. Pass --force to redownload.`)
    return
  }

  const { platform, arch } = detectPlatform()
  const filename = `pocketbase_${version}_${platform}_${arch}.zip`
  const urls = [
    `https://github.com/pocketbase/pocketbase/releases/download/v${version}/${filename}`,
    `https://ganigeorgiev.com/pocketbase/pocketbase/releases/download/v${version}/${filename}`
  ]

  let buf = null
  let lastErr = null
  for (const url of urls) {
    try {
      console.log(`Downloading PocketBase v${version} from ${url}...`)
      const res = await fetch(url, { redirect: 'follow' })
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`)
      buf = Buffer.from(await res.arrayBuffer())
      break
    } catch (err) {
      lastErr = err
      console.warn(`Failed from ${url}: ${err.message}`)
    }
  }

  if (!buf) {
    throw new Error(`Could not download PocketBase v${version}: ${lastErr?.message}`)
  }

  const tmpZip = path.join(os.tmpdir(), filename)
  fs.writeFileSync(tmpZip, buf)

  try {
    if (isWin) {
      execFileSync('powershell', ['-Command', `Expand-Archive -Path '${tmpZip}' -DestinationPath '${pbDir}' -Force`], {
        stdio: 'inherit'
      })
    } else {
      execFileSync('unzip', ['-o', tmpZip, binaryName, '-d', pbDir], { stdio: 'inherit' })
      fs.chmodSync(binaryPath, 0o755)
    }
  } finally {
    fs.rmSync(tmpZip, { force: true })
  }

  console.log(`PocketBase v${version} ready at ${binaryPath}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
