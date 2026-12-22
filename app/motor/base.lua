-- Inicializa o PoB2 sem interface. Isolado: nao grava nada na pasta do usuario.
io.stdout:setvbuf("no")
local out = io.stdout
function emit(s) out:write("@@", s, "\n") end
dofile(MOTOR_DIR .. "/HeadlessWrapper.lua")
