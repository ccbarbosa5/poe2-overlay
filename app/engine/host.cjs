// Runs PoB2 with its own LuaJIT (lua51.dll). Usage: host.cjs <pob_folder> <script.lua>. stdin/stdout are used by Lua itself.
const path = require('node:path'), koffi = require(process.env.KOFFI || 'koffi');
const [pob, script] = process.argv.slice(2).map(p => path.resolve(p));
process.chdir(pob); process.env.PATH = pob + ';' + process.env.PATH;
const l = koffi.load(path.join(pob, 'lua51.dll'));
const newState = l.func('void *luaL_newstate()'), libs = l.func('void luaL_openlibs(void *L)'), loadChunk = l.func('int luaL_loadstring(void *L, const char *s)');
const call = l.func('int lua_pcall(void *L, int a, int r, int e)'), text = l.func('const char *lua_tolstring(void *L, int i, void *n)');
const f = p => p.replaceAll('\\', '/'), S = newState(); libs(S);
const boot = `arg={}; ENGINE_DIR=[[${f(path.relative(pob, path.dirname(script)))}]]; package.path='./lua/?.lua;./lua/?/init.lua;'..package.path; package.cpath='./?.dll;'..package.cpath; dofile(ENGINE_DIR..'/${path.basename(script)}')`;
if (loadChunk(S, boot) || call(S, 0, 0, 0)) { process.stderr.write((text(S, -1, null) || '?') + '\n'); process.exit(1); }
