$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force build | Out-Null
function Confirm-ToolResult { if ($LASTEXITCODE -ne 0) { throw "Build failed $LASTEXITCODE" } }
$llvm = if ($env:EMSDK) {Join-Path $env:EMSDK 'upstream\bin'} else {'llvm\bin'}
$clang = if(Test-Path "$llvm\clang++.exe") { "$llvm\clang++.exe" } else { 'clang++' }
& $clang --target=wasm32 -std=c++17 -ffreestanding -fno-builtin -O3 -fno-exceptions -nostdlib -c src/blocks.cpp -o build/blocks.o
Confirm-ToolResult
rustc --edition 2021 --crate-type lib --emit=obj -C panic=abort -C opt-level=3 --target wasm32-unknown-emscripten ..\Engine\Physics\wing_flight.rs -o build/bird.o
Confirm-ToolResult
$lld=Join-Path (rustc --print sysroot) "lib\rustlib\$((rustc -vV | Select-String '^host: ').ToString().Substring(6))\bin\rust-lld.exe"
& $lld -flavor wasm --no-entry --strip-all --export=build --export=skyline --export=platforms --export=platform_count --export=home_runs --export=home_count --export=roof_runs --export=roof_count --export=city_build --export=ground_step --export=clear_probes --export=light_block --export=light_index --export=lamp_records --export=emitter_shapes --export=emitter_records --export=active_lights --export=resolve_probes --export=boxes --export=solids --export=lights --export=machines --export=nm --export=box_capacity --export=light_capacity --export=solid_capacity --export=machine_capacity --export=nl --export=ns --export=wing_tick --export=wing_pointer --export=boom --export=mist --export=bounds_pointer build/blocks.o build/bird.o -o build/nightrook.wasm
Confirm-ToolResult
node tools/verify.cjs
Confirm-ToolResult
if(Test-Path tools/pack.cjs){node tools/pack.cjs; Confirm-ToolResult}

