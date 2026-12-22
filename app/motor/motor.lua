-- Motor do app: um pedido JSON por linha no stdin, uma resposta "@@{json}" por linha no stdout.
-- Nunca grava arquivos: cada item entra na build em memoria, e medido e sai.
dofile(MOTOR_DIR .. "/base.lua")
local json = require("dkjson")
local calcs = LoadModule("Modules/Calcs")

local function limpo(s) return (tostring(s or ""):gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", "")) end
local function arred(v)
	if type(v) ~= "number" or v ~= v or v == math.huge or v == -math.huge then return 0 end
	return math.floor(v * 100 + 0.5) / 100
end
local function quadro() build.buildFlag = true; runCallback("OnFrame") end
local function recalc() build.calcsTab:BuildOutput() end

------------------------------------------------------------------ build
local CENARIOS = { chefe = "Pinnacle", mapa = "None" }
local function gemaPrincipal(g)
	for _, gem in ipairs(g.gemList) do
		if gem.gemData and not gem.gemData.grantedEffect.support then return gem end
	end
end
local function ehEspectro(gem) return gem.gemData and gem.gemData.name:match("Spectre") end
local function semTipo(gem) return not (gem.skillMinion and data.minions[gem.skillMinion]) end

local function carregar(p)
	loadBuildFromXML(p.xml, "app")
	if __mainObject__.promptMsg then
		local m = limpo(__mainObject__.promptMsg); __mainObject__.promptMsg = nil
		error("PoB2: " .. m)
	end
	build = __mainObject__.main.modes["BUILD"]
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		for _, gem in ipairs(g.gemList) do
			if p.espectro and data.minions[p.espectro] and ehEspectro(gem) then
				if not isValueInArray(build.spectreList, p.espectro) then table.insert(build.spectreList, p.espectro) end
				gem.skillMinion, gem.skillMinionCalcs = p.espectro, p.espectro
			end
		end
	end
	build.configTab.input.enemyIsBoss = CENARIOS[p.cenario or "chefe"] or CENARIOS.chefe
	build.configTab:BuildModList()
	quadro()
end

------------------------------------------------------------------ medicao
local STATS = { "Life", "EnergyShield", "Mana", "Spirit", "SpiritUnreserved", "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist",
	"TotalEHP", "MovementSpeedMod", "FireResistTotal", "ColdResistTotal", "LightningResistTotal", "ChaosResistTotal",
	"PhysicalDamageReduction", "EvadeChance", "EffectiveBlockChance", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken",
	"LifeRegenRecovery", "ManaRegenRecovery", "EnergyShieldRecharge", "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt" }

-- Espectros: quantos cabem no Spirit livre (a importacao nao diz quantos estao ativos)
local function contarEspectros()
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = gemaPrincipal(g)
		if gem and g.enabled and ehEspectro(gem) and not semTipo(gem) then
			gem.count = 1; recalc()
			local o = build.calcsTab.mainOutput
			local r1, livre = o.SpiritReserved or 0, o.SpiritUnreserved or 0
			gem.count = 2; recalc()
			local custo, n = (build.calcsTab.mainOutput.SpiritReserved or 0) - r1, 1
			if custo > 0 then n = math.max(1, 1 + math.floor(livre / custo)) end
			gem.count = n; recalc()
			while n > 1 and build.calcsTab.mainOutput.SpiritUnreserved < 0 do n = n - 1; gem.count = n; recalc() end
		end
	end
end

-- Os conjuntos de armas valem ao mesmo tempo: o outro conta se tiver algo equipado
local function conjunto(s) return s and s:match("^Weapon %d( .+)$") or "" end
local function temConjunto(c)
	for _, n in ipairs({ "Weapon 1", "Weapon 2" }) do
		local x = build.itemsTab.slots[n .. c]
		if x and x.selItemId and x.selItemId ~= 0 then return true end
	end
	return false
end

-- Mede as habilidades. quer = nil: todas; "lacaios": so lacaios; outra chave: so ela.
local function habilidades(quer)
	local lista, vistos, antes = {}, {}, build.mainSocketGroup
	for i, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = gemaPrincipal(g)
		if gem and g.enabled and (conjunto(g.slot) == "" or temConjunto(conjunto(g.slot))) then
			for k, sk in ipairs(g.displaySkillList or {}) do
				local ef = sk.activeEffect.grantedEffect
				local padrao = (gem.gemId or gem.gemData.id or ""):match("PlayerDefault") and true or nil
				local chave = limpo(gem.gemData.name) .. "|" .. ef.id
				if (sk.minion and ef.name ~= "Command" and (not quer or quer == "lacaios")) or (not sk.minion and (not quer or quer == chave)) then
					local ant = g.mainActiveSkill
					build.mainSocketGroup, g.mainActiveSkill = i, k
					local ok, env = pcall(calcs.buildOutput, build, "MAIN")
					g.mainActiveSkill = ant
					if ok then
						local o = env.player.output
						local m = sk.minion and (o.Minion or {}) or o
						local dps, n = m.CombinedDPS or m.TotalDPS or 0, 1
						if sk.minion then n = (o.ActiveMinionLimit or 0) > 0 and o.ActiveMinionLimit or gem.count or 1 end
						if dps ~= dps or dps == math.huge then dps = 0 end
						if vistos[chave] and not sk.minion then -- mesma habilidade em dois grupos: vale a mais forte
							if dps > vistos[chave].dps then vistos[chave].dps = arred(dps) end
						else
							local h = { chave = chave, nome = limpo(ef.name), padrao = padrao, lacaio = sk.minion and sk.minion.minionData.name or nil, quantidade = sk.minion and n or nil, dps = arred(dps * n),
								golpe = arred(m.AverageDamage), vel = arred(m.Speed), crit = arred(m.CritChance), mult = arred(m.CritMultiplier) }
							lista[#lista + 1] = h; vistos[chave] = h
						end
					end
				end
			end
		end
	end
	build.mainSocketGroup = antes
	recalc()
	return lista
end

local function medir(quer)
	contarEspectros()
	local r, dps, hab = {}, 0, nil -- hab: a habilidade que mais bate, para os detalhes
	if quer then for _, h in ipairs(habilidades(quer)) do dps = dps + h.dps; if not hab or h.dps > hab.dps then hab = h end end end
	local o = build.calcsTab.mainOutput
	for _, k in ipairs(STATS) do r[k] = arred(o[k]) end
	return { stats = r, dps = arred(dps), hab = hab }
end

------------------------------------------------------------------ itens
local function novoItem(raw)
	local it = new("Item"):Item(raw)
	if not it.base then error("ITEM_DESCONHECIDO") end
	it:BuildModList()
	return it
end
local function desenho(base) return base.subType == "Warstaff" and "Quarterstaff" or base.type end
local function naoCalculados(item)
	local r = {}
	for _, tipo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
		for _, ml in ipairs(item[tipo] or {}) do
			if ml.extra and not ml.bonded and item:CheckModLineVariant(ml) then r[#r + 1] = limpo(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)) end
		end
	end
	return r
end
local function grupoDoItem(slot)
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		if g.slot == slot and g.source and g.source:match("^Item") then return g end
	end
end
local function equipar(s, texto)
	local slot, it = build.itemsTab.slots[s], novoItem(texto)
	local velho = grupoDoItem(s)
	local suportes = velho and { unpack(velho.gemList, 2) } or {}
	local marca, gema = {}, velho and velho.gemList[1] -- em que conjuntos a pessoa usa a habilidade, e se esta ligada
	if velho then for _, k in ipairs({ "set1", "set2", "set3", "enabled" }) do marca[k] = velho[k] end end
	local ligada, qual = gema and gema.enabled, gema and gema.skillId
	build.itemsTab:AddItem(it, true)
	slot:SetSelItemId(it.id)
	build.itemsTab:PopulateSlots()
	quadro()
	local novo = grupoDoItem(s) -- arma que concede habilidade: os suportes acompanham
	if novo and velho then
		for _, k in ipairs({ "set1", "set2", "set3" }) do novo[k] = marca[k] end
		if novo.gemList[1] and novo.gemList[1].skillId == qual then novo.enabled, novo.gemList[1].enabled = marca.enabled, ligada end
		if #novo.gemList == 1 then for _, x in ipairs(suportes) do table.insert(novo.gemList, x) end end
		build.skillsTab:ProcessSocketGroup(novo)
		quadro()
	end
end

------------------------------------------------------------------ operacoes
local OPS, VIVO = {}, nil
function OPS.versao() return { versao = launch.versionNumber } end
function OPS.carregar(p)
	VIVO = nil
	carregar(p)
	contarEspectros()
	local lista, lac, melhor = habilidades(), 0, nil
	local opcoes = {}
	for _, h in ipairs(lista) do
		if h.lacaio then lac = lac + h.dps
		elseif h.dps > 0 then opcoes[#opcoes + 1] = h end
	end
	if lac > 0 then opcoes[#opcoes + 1] = { chave = "lacaios", nome = "Lacaios", dps = arred(lac) } end
	table.sort(opcoes, function(a, b) -- o ataque basico da arma so vale se nao houver outra habilidade
		if (a.padrao or false) ~= (b.padrao or false) then return not a.padrao end
		return a.dps > b.dps
	end)
	for _, h in ipairs(opcoes) do if h.chave == p.principal then melhor = h end end
	melhor = melhor or opcoes[1]
	local esp
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = gemaPrincipal(g)
		if gem and g.enabled and ehEspectro(gem) then esp = { definido = not semTipo(gem), nome = not semTipo(gem) and data.minions[gem.skillMinion].name or nil } end
	end
	local equipados = 0
	for _, slot in ipairs(build.itemsTab.orderedSlots) do if slot.selItemId and slot.selItemId ~= 0 and not slot.nodeId then equipados = equipados + 1 end end
	VIVO = { p = p, quer = melhor and melhor.chave, antes = medir(melhor and melhor.chave) }
	return { classe = build.spec.curClassName, ascendencia = build.spec.curAscendClassName, nivel = build.characterLevel, equipados = equipados,
		habilidades = opcoes, principal = melhor and melhor.chave, espectro = esp, dps = VIVO.antes.dps, stats = VIVO.antes.stats }
end
function OPS.tipos(p) -- tipo de cada base, para escolher o desenho
	local r, porNome = {}, {}
	for k, b in pairs(data.itemBases) do porNome[b.name or k] = desenho(b) end
	for i, b in ipairs(p.bases) do r[i] = porNome[b] or false end
	return { tipos = r }
end
function OPS.espectros()
	local r, vistos = {}, {}
	for id, m in pairs(data.minions) do
		if id:match("^Metadata/Monsters") and not vistos[m.name] then vistos[m.name] = true; r[#r + 1] = { id = id, nome = m.name } end
	end
	table.sort(r, function(a, b) return a.nome < b.nome end)
	return r
end
local PECAS = { "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Ring 3", "Belt" }
local function cabe(tab, it, s)
	local slot = tab.slots[s]
	if not slot or not tab:IsItemValidForSlot(it, s) then return false end
	if s == "Ring 3" then return build.calcsTab.mainEnv.modDB:Flag(nil, "AdditionalRingSlot") and true or false end
	local c = conjunto(s)
	if s:match("^Weapon 2") and tab:IsItemValidForSlot(it, "Weapon 1" .. c) then -- arma (o cetro nao tem base.weapon): so na segunda mao de quem ja usa duas
		local a = tab.items[slot.selItemId or 0]
		if a and not tab:IsItemValidForSlot(a, "Weapon 1" .. c) then return "tira" end -- tomaria o lugar do escudo
		return a and true or false
	end
	return true
end
-- Linhas do proprio item, sem runas nem habilidade concedida, para saber se e o mesmo que esta equipado
local function linhas(it)
	local r = {}
	for _, tipo in ipairs({ "implicitModLines", "explicitModLines" }) do
		for _, ml in ipairs(it[tipo] or {}) do
			local l = limpo(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)):lower()
			if it:CheckModLineVariant(ml) and not ml.bonded and not l:match("^bonded:") and not l:match("^grants skill") then r[#r + 1] = l end
		end
	end
	table.sort(r)
	return table.concat(r, "\n")
end
-- Onde este item ja esta: encaixe e se os atributos batem
local function jaUsado(tab, it)
	local quase
	for _, slot in ipairs(tab.orderedSlots) do
		local a = tab.items[slot.selItemId or 0]
		if a and (not slot.nodeId or build.spec.allocNodes[slot.nodeId]) and a.rarity == it.rarity and a.name == it.name and a.baseName == it.baseName then
			if linhas(a) == linhas(it) then return slot, true end
			if it.rarity == "RARE" then quase = quase or slot end -- mesmo raro, melhorado depois
		end
	end
	return quase, false
end
function OPS.item(p)
	if not VIVO then error("SEM_BUILD") end
	local it, tab = novoItem(p.texto), build.itemsTab
	local r = { nome = limpo(it.name), base = it.baseName, raridade = it.rarity, tipo = desenho(it.base), nivelPede = it.requirements and it.requirements.level or 0, nivel = build.characterLevel,
		antes = VIVO.antes, naoCalculados = naoCalculados(it), resultados = {} }
	local nomes, tira = {}, {}
	local usado, mesmo = jaUsado(tab, it)
	if mesmo then
		r.resultados[1] = { slot = usado.slotName, atual = limpo(it.name), joia = usado.nodeId and true or nil, igual = true, stats = VIVO.antes.stats, dps = VIVO.antes.dps, hab = VIVO.antes.hab }
		return r
	end
	local pecas = { unpack(PECAS) }
	for _, slot in ipairs(tab.orderedSlots) do
		local c = conjunto(slot.slotName)
		if c ~= "" and not slot.nodeId and temConjunto(c) then pecas[#pecas + 1] = slot.slotName end
	end
	for _, s in ipairs(pecas) do
		local c = cabe(tab, it, s)
		if c == true or (c and p.outros) then nomes[#nomes + 1] = s; tira[s] = c == "tira" or nil end
	end
	for _, slot in ipairs(tab.orderedSlots) do
		if slot.nodeId and build.spec.allocNodes[slot.nodeId] and tab:IsItemValidForSlot(it, slot.slotName) then nomes[#nomes + 1] = slot.slotName end
	end
	if usado and isValueInArray(nomes, usado.slotName) then nomes = { usado.slotName } end
	for _, s in ipairs(nomes) do
		local slot = tab.slots[s]
		local velho = slot.selItemId
		local atual = velho and velho ~= 0 and tab.items[velho]
		local ok, erro = pcall(equipar, s, p.texto)
		local d = ok and medir(VIVO.quer) or { erro = limpo(erro) }
		d.slot, d.atual, d.joia, d.tira = s, atual and limpo(atual.name) or nil, slot.nodeId and true or nil, tira[s]
		r.resultados[#r.resultados + 1] = d
		if ok and not s:match("Weapon") and not slot.nodeId then
			local n = slot.selItemId
			slot:SetSelItemId(velho or 0)
			if n ~= velho and tab.items[n] then tab:DeleteItem(tab.items[n]) end
			tab:PopulateSlots(); quadro()
		else -- armas e joias mexem em gemas e na arvore: recarrega para garantir
			carregar(VIVO.p); tab = build.itemsTab
		end
	end
	-- Dois conjuntos de armas: so interessa o que muda a build; se nenhum muda, vale o primeiro
	local function muda(d) return d.erro or d.dps ~= VIVO.antes.dps or d.stats.TotalEHP ~= VIVO.antes.stats.TotalEHP or d.stats.SpiritUnreserved ~= VIVO.antes.stats.SpiritUnreserved end
	local efeito, dois = false, false
	for _, d in ipairs(r.resultados) do
		if d.slot:match("^Weapon") then efeito = efeito or (not d.tira and muda(d)) and true or false; dois = dois or conjunto(d.slot) ~= "" end
	end
	if dois then
		local l = {}
		for _, d in ipairs(r.resultados) do
			if not d.slot:match("^Weapon") or muda(d) or (not efeito and conjunto(d.slot) == "") then l[#l + 1] = d end
		end
		if #l > 0 then r.resultados = l end
	end
	return r
end
function OPS.vestidos() -- o que a pessoa usa hoje, para mostrar ao lado do guia
	local r = {}
	for _, s in ipairs(PECAS) do
		local slot = build.itemsTab.slots[s]
		local it = slot and slot.selItemId and build.itemsTab.items[slot.selItemId]
		if it and it.base then
			local l = {}
			for _, tipo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
				for _, ml in ipairs(it[tipo] or {}) do
					if it:CheckModLineVariant(ml) then l[#l + 1] = limpo(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)) end
				end
			end
			r[#r + 1] = { slot = s, nome = limpo(it.title or it.name), base = it.title and it.baseName or nil, unico = (it.rarity == "UNIQUE" or it.rarity == "RELIC") and true or false, raridade = it.rarity, tipo = desenho(it.base), linhas = l }
		end
	end
	return { itens = r }
end
function OPS.unico(p) -- texto de um item unico pelo nome, com os valores medios
	for _, lista in pairs(data.uniques) do
		for _, raw in pairs(lista) do
			if type(raw) == "string" and raw:match("^%s*([^\r\n]+)") == p.nome then return { texto = "Rarity: UNIQUE\n" .. raw:gsub("^%s+", "") } end
		end
	end
	return {}
end
function OPS.equipar(p) -- a pessoa equipou o item no jogo: devolve a build ja com ele
	if not VIVO then error("SEM_BUILD") end
	equipar(p.slot, p.texto)
	return { xml = build:SaveDB("app") }
end
function OPS.conferir() -- mede de novo a build carregada (testes)
	return { antes = VIVO.antes, agora = medir(VIVO.quer) }
end
function OPS.texto(p) -- texto do item equipado num encaixe (testes)
	local s = build.itemsTab.slots[p.slot]
	local it = s and s.selItemId and build.itemsTab.items[s.selItemId]
	return { texto = it and it:BuildRaw() or nil }
end

emit(json.encode({ pronto = true, versao = launch.versionNumber }))
for linha in io.stdin:lines() do
	local req = json.decode(linha)
	if req then
		local ok, r = xpcall(function() return (OPS[req.op] or error("op desconhecida"))(req) end,
			function(e) return limpo(e) .. "\n" .. debug.traceback("", 2):sub(1, 900) end)
		emit(json.encode({ id = req.id, ok = ok, r = ok and r or nil, erro = not ok and r or nil }))
	end
end
