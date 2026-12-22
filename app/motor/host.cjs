// Executa o PoB2 com a LuaJIT dele (lua51.dll). Uso: host.cjs <pasta_pob> <script.lua>. stdin/stdout sao usados pelo proprio Lua.
const path = require('node:path'), koffi = require(process.env.KOFFI || 'koffi');
const [pob, script] = process.argv.slice(2).map(p => path.resolve(p));
process.chdir(pob); process.env.PATH = pob + ';' + process.env.PATH;
const l = koffi.load(path.join(pob, 'lua51.dll'));
const nova = l.func('void *luaL_newstate()'), libs = l.func('void luaL_openlibs(void *L)'), carrega = l.func('int luaL_loadstring(void *L, const char *s)');
const chama = l.func('int lua_pcall(void *L, int a, int r, int e)'), texto = l.func('const char *lua_tolstring(void *L, int i, void *n)');
const f = p => p.replaceAll('\\', '/'), S = nova(); libs(S);
const boot = `arg={}; MOTOR_DIR=[[${f(path.relative(pob, path.dirname(script)))}]]; package.path='./lua/?.lua;./lua/?/init.lua;'..package.path; package.cpath='./?.dll;'..package.cpath; dofile(MOTOR_DIR..'/${path.basename(script)}')`;
if (carrega(S, boot) || chama(S, 0, 0, 0)) { process.stderr.write((texto(S, -1, null) || '?') + '\n'); process.exit(1); }
