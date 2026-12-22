-- Starts PoB2 without an interface. Isolated: writes nothing to the user's folder.
io.stdout:setvbuf("no")
local out = io.stdout
function emit(s) out:write("@@", s, "\n") end
dofile(ENGINE_DIR .. "/HeadlessWrapper.lua")
