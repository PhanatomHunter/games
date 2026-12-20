import {existsSync, mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'

export function compile(source, out, stack=262144) {
  mkdirSync('.work', {recursive:true})
  const win=process.platform==='win32'
  const bundled=resolve('.work/sdk/ziglang/zig'+(win?'.exe':''))
  const zig=process.env.ZIG || (existsSync(bundled) ? bundled : 'zig')
  const args=['c++','-target','wasm32-freestanding','-std=c++20','-O3',
    '-nostdlib','-fno-exceptions','-fno-rtti','-fno-math-errno','-ffp-contract=fast',
    '-fno-stack-protector','-fvisibility=hidden','-mbulk-memory','-Wl,--no-entry',
    '-Wl,--export-memory','-Wl,--export=__wasm_call_ctors','-Wl,--strip-all','-Wl,-z,stack-size='+stack,
    '-Wall','-Wextra','-Wno-unused-parameter','-Isource/engine','-I.work',
    source,'-o',out]
  execFileSync(zig,args,{stdio:'inherit'})
}
