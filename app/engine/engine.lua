-- The app's engine: one JSON request per line on stdin, one "@@{json}" answer per line on stdout.
-- Never writes files: each item goes into the in-memory build, is measured and leaves.
dofile(ENGINE_DIR .. "/base.lua")
local json = require("dkjson")
local calcs = LoadModule("Modules/Calcs")

local function clean(s) return (tostring(s or ""):gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", "")) end
local function round(v)
	if type(v) ~= "number" or v ~= v or v == math.huge or v == -math.huge then return 0 end
	return math.floor(v * 100 + 0.5) / 100
end
local function frame() build.buildFlag = true; runCallback("OnFrame") end
local function recalc() build.calcsTab:BuildOutput() end

------------------------------------------------------------------ build
local SCENARIOS = { boss = "Pinnacle", maps = "None" }
local function mainGem(g)
	for _, gem in ipairs(g.gemList) do
		if gem.gemData and not gem.gemData.grantedEffect.support then return gem end
	end
end
local function isSpectre(gem) return gem.gemData and gem.gemData.name:match("Spectre") end
local function untyped(gem) return not (gem.skillMinion and data.minions[gem.skillMinion]) end

-- Some sites leave these attributes out when they are empty, and PoB2 stops without them
local function complete(xml)
	return (xml:gsub("<AttributeOverride([^>]*)>", function(a)
		local close = a:match("/%s*$") and "/" or ""
		a = a:gsub("/%s*$", "")
		for _, k in ipairs({ "strNodes", "dexNodes", "intNodes" }) do if not a:find(k .. "=", 1, true) then a = a .. " " .. k .. '=""' end end
		return "<AttributeOverride" .. a .. close .. ">"
	end))
end
-- The Spectre gems in use, in the order of the build. Each one can be a different monster
local FIXED = setmetatable({}, { __mode = "k" }) -- how many the player said are active, by gem
local OWNED = setmetatable({}, { __mode = "k" }) -- the monster that came with the build, by gem
local function spectreGems()
	local r = {}
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = mainGem(g)
		if gem and g.enabled and isSpectre(gem) then r[#r + 1] = gem end
	end
	return r
end
-- Different monsters can share a name (there are three Vaal Guards). What tells them apart is what the player can see: the Spirit, the attacks and where they are found.
-- KIND gives the same id to the ones with nothing to tell them apart, as some are in the game data more than once
local KIND, DETAIL -- KIND: id -> id of the first equal one; DETAIL: by that id, only for repeated names
local function kinds()
	if KIND then return KIND end
	KIND, DETAIL = {}, {}
	local ids, look, first, names = {}, {}, {}, {}
	for id in pairs(data.minions) do if id:match("^Metadata/Monsters") then ids[#ids + 1] = id end end
	table.sort(ids, function(a, b) -- the ones with a known place first, then the shortest id: always the same order
		local x, y = data.minions[a].spawnLocation, data.minions[b].spawnLocation
		x, y = x and #x > 0 or false, y and #y > 0 or false
		if x ~= y then return x end
		return #a == #b and a < b or #a < #b
	end)
	for _, id in ipairs(ids) do
		local m, l, seen = data.minions[id], {}, {}
		for _, s in ipairs(m.skillList or {}) do
			local x = data.skills[s]
			local n = x and x.name and clean(x.name)
			if n and n ~= "" and not seen[n] and #l < 3 then seen[n] = true; l[#l + 1] = n end
		end
		local place = m.spawnLocation and m.spawnLocation[1]
		local d = { spirit = m.spectreReservation, skills = table.concat(l, ", "), place = place and clean(place) }
		local base = table.concat({ m.name, tostring(d.spirit), d.skills }, "|")
		local key = base .. "|" .. (d.place or "")
		local same = first[key] or not d.place and look[base] -- one with no known place is taken as the one that has it
		if not same then
			same = id; first[key], look[base] = id, look[base] or id
			names[m.name] = names[m.name] or {}; table.insert(names[m.name], { id = id, d = d })
		end
		KIND[id] = same
	end
	for _, l in pairs(names) do if #l > 1 then for _, x in ipairs(l) do DETAIL[x.id] = x.d end end end
	return KIND
end
local function detail(id) return DETAIL[kinds()[id] or id] end
-- Spectres the player adds by hand: each one copies the first Spectre gem (level and supports) with another monster. One that the build has by now isn't added
local PLANNED = setmetatable({}, { __mode = "k" }) -- the skill groups that are not in the build
local GEM_FIELDS = { "gemId", "skillId", "variantId", "nameSpec", "level", "quality", "enabled", "enableGlobal1", "enableGlobal2", "corrupted", "corruptLevel" }
local function planSpectres(l)
	local tab, first, has = build.skillsTab, nil, {}
	for _, g in ipairs(tab.socketGroupList) do
		local gem = mainGem(g)
		if gem and g.enabled and isSpectre(gem) then first = first or g; if not untyped(gem) then has[kinds()[gem.skillMinion] or gem.skillMinion] = true end end
	end
	if not first then return end
	for _, c in ipairs(l) do
		local m = data.minions[c.id]
		local kind = kinds()[c.id] or c.id
		if m and not has[kind] then
			has[kind] = true
			local main, g = mainGem(first), { label = "", enabled = true, gemList = {}, mainActiveSkill = 1, mainActiveSkillCalcs = 1, set1 = first.set1, set2 = first.set2 }
			for _, x in ipairs(first.gemList) do
				if x == main or x.gemData and x.gemData.grantedEffect.support and not x.gemData.grantedEffect.isLineage then -- a lineage support can only be used once
					local n = { count = 1 }
					for _, k in ipairs(GEM_FIELDS) do n[k] = x[k] end
					if x == main then n.skillMinion, n.skillMinionCalcs = c.id, c.id; FIXED[n] = c.count end
					g.gemList[#g.gemList + 1] = n
				end
			end
			if not isValueInArray(build.spectreList, c.id) then table.insert(build.spectreList, c.id) end
			table.insert(tab.socketGroupList, g); tab:ProcessSocketGroup(g); PLANNED[g] = true
		end
	end
end
local ORIGINAL = setmetatable({}, { __mode = "k" }) -- the monster fields as they came, to save the build without the player's choices
local function load(p)
	-- A build from a game version newer than this engine would load as another class with no damage
	local target = p.xml:match('<Build [^>]-targetVersion="([^"]*)"')
	if target and target ~= liveTargetVersion then error("NEWER_VERSION", 0) end
	for v in p.xml:gmatch('<Spec [^>]-treeVersion="([^"]*)"') do if not treeVersions[v] then error("NEWER_VERSION", 0) end end
	loadBuildFromXML(complete(p.xml), "app")
	if __mainObject__.promptMsg then
		local m = clean(__mainObject__.promptMsg); __mainObject__.promptMsg = nil
		error("PoB2: " .. m)
	end
	build = __mainObject__.main.modes["BUILD"]
	for i, gem in ipairs(spectreGems()) do
		local c, own = p.spectres and p.spectres[i], untyped(gem) and "" or gem.skillMinion
		OWNED[gem], ORIGINAL[gem] = own, { gem.skillMinion, gem.skillMinionCalcs }
		if c and (not c.was or c.was == own) then -- a choice made for another monster doesn't count any more
			if c.id and data.minions[c.id] then
				if not isValueInArray(build.spectreList, c.id) then table.insert(build.spectreList, c.id) end
				gem.skillMinion, gem.skillMinionCalcs = c.id, c.id
			end
			FIXED[gem] = c.count
		end
	end
	if p.planned then planSpectres(p.planned) end
	build.configTab.input.enemyIsBoss = SCENARIOS[p.scenario or "boss"] or SCENARIOS.boss
	build.configTab:BuildModList()
	build.itemsTab:PopulateSlots() -- takes off now what can't be worn, or it would only go when the first item is measured
	frame()
end

------------------------------------------------------------------ measuring
local STATS = { "Life", "EnergyShield", "Mana", "Spirit", "SpiritUnreserved", "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist",
	"TotalEHP", "MovementSpeedMod", "FireResistTotal", "ColdResistTotal", "LightningResistTotal", "ChaosResistTotal",
	"PhysicalDamageReduction", "EvadeChance", "EffectiveBlockChance", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken",
	"LifeRegenRecovery", "ManaRegenRecovery", "EnergyShieldRecharge", "ManaUnreserved", "LifeUnreserved", "PowerChargesMax", "FrenzyChargesMax", "EnduranceChargesMax", "EnemyCurseLimit", "StunThreshold", "AilmentThreshold", "DeflectChance",
	"Ward", "LifeLeechGainRate", "EffectiveLootRarityMod", "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt" }

-- Spectres: how many fit in the free Spirit (the import does not say how many are active)
local SPECTRES = {} -- name, how many are active, and the Spirit each one takes
local function countSpectres()
	SPECTRES = {}
	local gems = spectreGems()
	for _, gem in ipairs(gems) do gem.count = FIXED[gem] or 1 end -- the ones the player set take their Spirit first
	local function free() recalc(); return build.calcsTab.mainOutput.SpiritUnreserved or 0 end
	local left, dirty = free(), false -- left: with the counts as they are. Each recalculation is slow, so none is made twice
	for _, gem in ipairs(gems) do
		if not untyped(gem) then
			local n = gem.count
			gem.count = n + 1
			local after = free()
			local cost, want = left - after, n
			if not FIXED[gem] and cost > 0 then want = math.max(1, 1 + math.floor(left / cost)) end
			gem.count, dirty = want, want == n
			if want == n + 1 then left = after elseif want ~= n then left = free() end
			while not FIXED[gem] and want > 1 and left < 0 do want = want - 1; gem.count = want; left = free() end
			SPECTRES[#SPECTRES + 1] = { name = clean(data.minions[gem.skillMinion].name), count = want, cost = cost, fixed = FIXED[gem] and true or nil }
		end
	end
	if dirty then recalc() end
end

-- Weapon sets count at the same time: the other one counts if it has something equipped
local function weaponSet(s) return s and s:match("^Weapon %d( .+)$") or "" end
local function hasSet(c)
	for _, n in ipairs({ "Weapon 1", "Weapon 2" }) do
		local x = build.itemsTab.slots[n .. c]
		if x and x.selItemId and x.selItemId ~= 0 then return true end
	end
	return false
end

-- Damage that comes on its own (triggers, heralds) or while blocking isn't what the player builds around
local OWN = nil -- skill group picked by whoever saved the build
local BLOCKS = { ["Parry"] = true, ["Raise Shield"] = true, ["Resonating Shield"] = true }
local function sideSkill(sk, gem)
	local ef, types = sk.activeEffect.grantedEffect, sk.skillTypes or {}
	return types[SkillType.Triggered] or types[SkillType.InbuiltTrigger] or types[SkillType.Herald] or ef.triggered or sk.skillData.triggered or sk.skillData.triggeredByUnique
		or BLOCKS[clean(gem.gemData.name)] or gem.gemData.name:match("^Herald of") and true or false
end
local function countSupports(g)
	local n = 0
	for _, gem in ipairs(g.gemList) do if gem.enabled and gem.gemData and gem.gemData.grantedEffect.support then n = n + 1 end end
	return n
end

-- Measures the skills. want = nil: all; "minions": minions only; a table: the whole character (see overall); any other key: just that one. only: every skill of this one group
local function skills(want, only)
	local list, seen, before, nth, many = {}, {}, build.mainSocketGroup, 0, #spectreGems() > 1
	local every = type(want) == "table" and want
	for i, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = mainGem(g)
		if gem and g.enabled and isSpectre(gem) then nth = nth + 1 end -- two Spectre gems are two skills
		if gem and g.enabled and (not only or g == only) and (weaponSet(g.slot) == "" or hasSet(weaponSet(g.slot))) then
			for k, sk in ipairs(g.displaySkillList or {}) do
				local ef = sk.activeEffect.grantedEffect
				local isDefault = (gem.gemId or gem.gemData.id or ""):match("PlayerDefault") and true or nil
				local key = clean(gem.gemData.name) .. "|" .. ef.id .. (nth > 1 and isSpectre(gem) and "|" .. nth or "")
				if (sk.minion and ef.name ~= "Command" and (not want or want == "minions" or want == key or every and every.keys.minions)) or (not sk.minion and (not want or want == key or every and every.keys[key])) then
					local prev = g.mainActiveSkill
					build.mainSocketGroup, g.mainActiveSkill = i, k
					local ok, env = pcall(calcs.buildOutput, build, "MAIN")
					g.mainActiveSkill = prev
					if ok then
						local o = env.player.output
						local m = sk.minion and (o.Minion or {}) or o
						local dps, n = m.CombinedDPS or m.TotalDPS or 0, 1
						if sk.minion then n = (o.ActiveMinionLimit or 0) > 0 and o.ActiveMinionLimit or gem.count or 1 end
						if dps ~= dps or dps == math.huge then dps = 0 end
						if seen[key] and not sk.minion then -- same skill in two groups: the strongest counts
							if dps > seen[key].dps then seen[key].dps = round(dps) end
						else
							local name = clean(ef.name) -- the engine names every Spectre skill after the last monster of the build
							if sk.minion and isSpectre(gem) then name = (many and "Spectre " .. nth or "Spectre") .. ": " .. clean(sk.minion.minionData.name) end
							local h = { key = key, name = name, isDefault = isDefault, minion = sk.minion and sk.minion.minionData.name or nil, count = sk.minion and n or nil, dps = round(dps * n),
								main = not sideSkill(sk, gem), supports = countSupports(g), own = i == OWN and k == (g.mainActiveSkill or 1) or nil,
								hit = round(m.AverageDamage), speed = round(m.Speed), crit = round(m.CritChance), mult = round(m.CritMultiplier),
								chance = round(m.HitChance or m.AccuracyHitChance), manaCost = round(o.ManaCost), lifeCost = round(o.LifeCost), manaPerSecond = round(o.ManaPerSecondCost), projectiles = round(m.ProjectileCount), radius = round(m.AreaOfEffectRadiusMetres) }
							list[#list + 1] = h; seen[key] = h
						end
					end
				end
			end
		end
	end
	build.mainSocketGroup = before
	recalc()
	return list
end

-- Everything worn or used that asks for more of an attribute than the character has: items by slot, skill gems by name, and the support gems, which add up
local REFS = {} -- what each entry is, to turn it off
local function lacking(o)
	local r, seen = {}, {}
	REFS = {}
	local function add(e, ref) local id = e.attr .. (e.slot or "") .. (e.name or ""); if not seen[id] then seen[id] = true; e.id = id; r[#r + 1] = e; REFS[id] = ref end end
	for _, k in ipairs({ "Str", "Dex", "Int" }) do
		local has, top = o[k] or 0, o["Req" .. k] or 0
		if top > has then
			for _, x in ipairs(build.calcsTab.mainEnv.requirementsTable or {}) do
				if (x[k] or 0) > 0 then
					local n, e, ref = x[k], nil, nil
					if x.source == "Item" then n = o[k .. "RequirementsOn" .. x.sourceSlot] or n; e, ref = { slot = x.sourceSlot, name = clean(x.sourceItem.title or x.sourceItem.name) }, { slot = x.sourceSlot }
					elseif x.source == "Gem" then n = math.floor(n * (o.GlobalGemAttributeRequirements or 1)); e, ref = { name = clean(x.sourceGem.nameSpec) }, { gem = x.sourceGem }
					elseif x.source == "Support Gems" then e = { supports = true } end
					if e and n > has and n <= top then e.attr, e.n = k, math.ceil(n - has); add(e, ref) end
				end
			end
		end
	end
	return r
end

-- The whole character: every skill the player uses (with at least one support; not triggers, heralds or basic attacks), and the minions together as one. Nil when there is only one
local INDEX = 10000
local function overall(list)
	local w, minions, supports = { list = {}, keys = {}, gems = {} }, 0, 0
	for _, h in ipairs(list) do if h.minion then minions = minions + h.dps; supports = math.max(supports, h.supports) end end
	local function add(key, name) w.list[#w.list + 1] = { key = key, name = name }; w.keys[key] = true end
	for _, h in ipairs(list) do
		if not h.minion and h.main and not h.isDefault and h.supports > 0 and h.dps > 0 and not w.keys[h.key] then add(h.key, h.name); w.gems[h.key:match("^[^|]+")] = true end
	end
	if minions > 0 and supports > 0 then
		add("minions", "Minions")
		for _, h in ipairs(list) do if h.minion then w.gems[h.key:match("^[^|]+")] = true end end
	end
	return #w.list > 1 and w or nil
end
-- Each skill counts the same, however hard it hits: dps is the average of what each one does compared to today, where today is INDEX. Not real damage, only good to compare
local function average(want, list)
	local by, parts, total = {}, {}, 0
	for _, h in ipairs(list) do
		local k = h.minion and "minions" or h.key
		if k ~= "minions" then by[k] = h else by[k] = by[k] or { key = k, name = "Minions", dps = 0 }; by[k].dps = by[k].dps + h.dps end
	end
	for i, x in ipairs(want.list) do
		local p = by[x.key] or { key = x.key, name = x.name, dps = 0 }
		x.base = x.base or p.dps
		if x.base > 0 then total = total + p.dps / x.base end
		parts[i] = p
	end
	return total / #want.list * INDEX, parts
end

local function measure(want, sameSpirit)
	if not sameSpirit then countSpectres() end
	local r, dps, skill = {}, 0, nil -- skill: the hardest hitting one, for the details
	local minions, parts, list = {}, nil, want and skills(want)
	if want then for _, h in ipairs(list) do if h.minion then minions[#minions + 1] = { name = h.minion, count = h.count } end; dps = dps + h.dps; if not skill or h.dps > skill.dps then skill = h end end end
	if type(want) == "table" then skill = nil; dps, parts = average(want, list) end
	local o = build.calcsTab.mainOutput
	for _, k in ipairs(STATS) do r[k] = round(o[k]) end
	local spirit = {} -- what takes Spirit, to say what a shortage would turn off
	for _, sk in ipairs(build.calcsTab.mainEnv.player.activeSkillList) do
		local n = sk.skillData.SpiritReservedBase
		if n and n > 0 then spirit[#spirit + 1] = { name = clean(sk.activeEffect.grantedEffect.name), cost = round(n) } end
	end
	return { stats = r, dps = round(dps), skill = skill, parts = parts, lacking = lacking(o), minions = minions, spectres = SPECTRES, spirit = spirit }
end

------------------------------------------------------------------ items
local function newItem(raw)
	local it = new("Item"):Item(raw)
	if not it.base then error("UNKNOWN_ITEM", 0) end
	it:BuildModList()
	return it
end
local function artType(base) return base.subType == "Warstaff" and "Quarterstaff" or base.type end
local function notCalculated(item)
	local r = {}
	for _, kind in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
		for _, ml in ipairs(item[kind] or {}) do
			if ml.extra and not ml.bonded and item:CheckModLineVariant(ml) then r[#r + 1] = clean(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)) end
		end
	end
	return r
end
local function itemGroup(slot)
	for _, g in ipairs(build.skillsTab.socketGroupList) do
		if g.slot == slot and g.source and g.source:match("^Item") then return g end
	end
end
local function equip(s, text)
	local slot, it = build.itemsTab.slots[s], type(text) == "string" and newItem(text) or text
	local old = itemGroup(s)
	local supports = old and { unpack(old.gemList, 2) } or {}
	local marks, gem = {}, old and old.gemList[1] -- which sets the user uses the skill in, and whether it is on
	if old then for _, k in ipairs({ "set1", "set2", "set3", "enabled" }) do marks[k] = old[k] end end
	local wasEnabled, which = gem and gem.enabled, gem and gem.skillId
	build.itemsTab:AddItem(it, true)
	slot:SetSelItemId(it.id)
	build.itemsTab:PopulateSlots()
	frame()
	local fresh = itemGroup(s) -- weapon that grants a skill: its supports come along
	if fresh and old then
		for _, k in ipairs({ "set1", "set2", "set3" }) do fresh[k] = marks[k] end
		if fresh.gemList[1] and fresh.gemList[1].skillId == which then fresh.enabled, fresh.gemList[1].enabled = marks.enabled, wasEnabled end
		if #fresh.gemList == 1 then for _, x in ipairs(supports) do table.insert(fresh.gemList, x) end end
		build.skillsTab:ProcessSocketGroup(fresh)
		frame()
	end
end

------------------------------------------------------------------ operations
local OPS, LIVE = {}, nil
-- What the swap leaves without attributes stops working in game: turns it off and measures again. Support gems are left on: which ones stop is up to the game, see OPS.worst
local function settle(s, d)
	local before, gone, touched, attrs = {}, {}, false, { Str = d.stats.Str, Dex = d.stats.Dex, Int = d.stats.Int }
	for _, e in ipairs(LIVE.before.lacking) do before[e.id] = true end
	local function off(e) return not before[e.id] and e.slot ~= s end
	for _ = 1, 3 do
		local l = {}
		for _, e in ipairs(d.lacking) do if off(e) and REFS[e.id] then l[#l + 1] = e end end
		if #l == 0 then break end
		for _, e in ipairs(l) do
			local x = REFS[e.id]
			gone[#gone + 1] = e
			if x.gem then x.gem.enabled = false else build.itemsTab.slots[x.slot]:SetSelItemId(0) end
		end
		for _, g in ipairs(build.skillsTab.socketGroupList) do build.skillsTab:ProcessSocketGroup(g) end
		build.itemsTab:PopulateSlots(); frame(); touched = true
		local own = {}
		for _, e in ipairs(d.lacking) do if e.slot == s then own[#own + 1] = e end end
		d = measure(LIVE.want)
		for _, e in ipairs(own) do d.lacking[#d.lacking + 1] = e end
	end
	for _, e in ipairs(gone) do d.lacking[#d.lacking + 1] = e end
	d.attrs = attrs -- what the swap itself leaves, before anything stops working
	return d, touched
end
function OPS.version() return { version = launch.versionNumber } end
function OPS.load(p)
	LIVE = nil
	load(p)
	countSpectres()
	OWN = build.mainSocketGroup
	local list, minionDps, best = skills(), 0, nil
	local options, each, all = {}, {}, { key = "minions", name = "Minions", main = true, supports = 0 }
	for _, h in ipairs(list) do
		if h.minion then
			minionDps = minionDps + h.dps; all.supports, all.own = math.max(all.supports, h.supports), all.own or h.own
			if h.dps > 0 then each[#each + 1] = h end
		elseif h.dps > 0 then options[#options + 1] = h end
	end
	if minionDps > 0 then all.dps = round(minionDps); options[#options + 1] = all end
	table.sort(options, function(a, b) -- the weapon's basic attack only counts when there is no other skill
		if (a.isDefault or false) ~= (b.isDefault or false) then return not a.isDefault end
		return a.dps > b.dps
	end)
	-- The main skill: one the player uses, with about as many supports as the best supported one. Among those, the one the build was saved on, if it does real damage, or the strongest
	local most, auto, own = 0, nil, nil
	for _, h in ipairs(options) do if h.main and not h.isDefault then most = math.max(most, h.supports) end end
	for _, h in ipairs(options) do
		if h.main and not h.isDefault and h.supports >= most - 1 then
			auto = auto or h
			if h.own and h.dps >= auto.dps * 0.25 then own = own or h end
		end
	end
	if #each > 1 then table.sort(each, function(a, b) return a.dps > b.dps end); for _, h in ipairs(each) do options[#options + 1] = h end end
	local whole = overall(list)
	if whole then table.insert(options, 1, { key = "overall", name = "Whole character", supports = 0, dps = 0 }) end
	for _, h in ipairs(options) do if h.key == p.mainSkill then best = h end end
	best = best or own or auto or options[whole and 2 or 1]
	local gems, names, defined = {}, {}, true
	local planned = {}
	for g in pairs(PLANNED) do local gem = mainGem(g); if gem then planned[gem] = true end end
	for i, gem in ipairs(spectreGems()) do
		local name = not untyped(gem) and clean(data.minions[gem.skillMinion].name) or nil
		gems[i] = { name = name, own = OWNED[gem], id = name and gem.skillMinion, count = name and gem.count, fixed = FIXED[gem] and true or false, planned = planned[gem], kind = name and kinds()[gem.skillMinion], detail = name and detail(gem.skillMinion) }
		if name then names[#names + 1] = name else defined = false end
	end
	local spectreName = #gems > 0 and { defined = defined, name = names[1] and table.concat(names, ", ") or nil, gems = gems } or nil
	local equippedCount = 0
	for _, slot in ipairs(build.itemsTab.orderedSlots) do if slot.selItemId and slot.selItemId ~= 0 and not slot.nodeId then equippedCount = equippedCount + 1 end end
	local want = best and best.key
	if want == "overall" then want = whole end
	LIVE = { p = p, want = want, before = measure(want) }
	return { className = build.spec.curClassName, ascendancy = build.spec.curAscendClassName, level = build.characterLevel, equippedCount = equippedCount,
		skills = options, mainSkill = best and best.key, compared = want == whole and whole and #whole.list or nil, spectre = spectreName, dps = LIVE.before.dps, stats = LIVE.before.stats, lacking = LIVE.before.lacking, spectres = LIVE.before.spectres, worn = OPS.wornItems().items }
end
function OPS.types(p) -- type of each base, to pick its picture
	local r, byName = {}, {}
	for k, b in pairs(data.itemBases) do byName[b.name or k] = artType(b) end
	local isBase = {}
	for i, b in ipairs(p.bases) do isBase[i] = byName[b] ~= nil end
	for _, list in pairs(data.uniques) do -- a unique's name also gives its type
		for _, raw in pairs(list) do
			local name, base = tostring(raw):match("^%s*([^\r\n]+)\r?\n([^\r\n]+)")
			if name and not byName[name] and byName[base] then byName[name] = byName[base] end
		end
	end
	for i, b in ipairs(p.bases) do r[i] = byName[b] or false end
	return { types = r, isBase = isBase }
end
function OPS.spectres()
	local r = {}
	for id, kind in pairs(kinds()) do if id == kind then r[#r + 1] = { id = id, name = data.minions[id].name, detail = detail(id) } end end
	table.sort(r, function(a, b) return a.name == b.name and a.id < b.id or a.name < b.name end)
	return r
end
local PIECES = { "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Ring 3", "Belt" }
local function fit(tab, it, s)
	local slot = tab.slots[s]
	if not slot or not tab:IsItemValidForSlot(it, s) then return false end
	if s == "Ring 3" then return build.calcsTab.mainEnv.modDB:Flag(nil, "AdditionalRingSlot") and true or false end
	local c = weaponSet(s)
	if s:match("^Weapon 2") and tab:IsItemValidForSlot(it, "Weapon 1" .. c) then -- weapon (sceptres have no base.weapon): off hand only for those already using two
		local a = tab.items[slot.selItemId or 0]
		if a and not tab:IsItemValidForSlot(a, "Weapon 1" .. c) then return "displaces" end -- would take the shield's place
		return a and true or false
	end
	return true
end
-- The item's own lines, without runes or granted skills, to tell whether it is the one being worn
local function lines(it)
	local r = {}
	for _, kind in ipairs({ "implicitModLines", "explicitModLines" }) do
		for _, ml in ipairs(it[kind] or {}) do
			local l = clean(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)):lower()
			if it:CheckModLineVariant(ml) and not ml.bonded and not l:match("^bonded:") and not l:match("^grants skill") then r[#r + 1] = l end
		end
	end
	table.sort(r)
	return table.concat(r, "\n")
end
-- Where this item already is: its slot and whether the stats match
local function findWorn(tab, it)
	local almost
	for _, slot in ipairs(tab.orderedSlots) do
		local a = tab.items[slot.selItemId or 0]
		if a and (not slot.nodeId or build.spec.allocNodes[slot.nodeId]) and a.rarity == it.rarity and a.name == it.name and a.baseName == it.baseName then
			if lines(a) == lines(it) then return slot, true end
			if it.rarity == "RARE" then almost = almost or slot end -- same rare, improved later
		end
	end
	return almost, false
end
function OPS.item(p)
	if not LIVE then error("NO_BUILD", 0) end
	local it, tab = newItem(p.text), build.itemsTab
	local r = { name = clean(it.name), base = it.baseName, rarity = it.rarity, type = artType(it.base), requiredLevel = it.requirements and it.requirements.level or 0, level = build.characterLevel,
		skill = type(LIVE.want) == "table" and "overall" or LIVE.want == "minions" and "minions" or LIVE.before.skill and LIVE.before.skill.name or nil, before = LIVE.before, notCalculated = notCalculated(it), results = {} }
	local names, displaces = {}, {}
	local wornSlot, exact = findWorn(tab, it)
	if exact and (not p.slot or wornSlot.slotName == p.slot) then
		r.results[1] = { slot = wornSlot.slotName, current = clean(it.name), jewel = wornSlot.nodeId and true or nil, same = true, stats = LIVE.before.stats, dps = LIVE.before.dps, skill = LIVE.before.skill, parts = LIVE.before.parts }
		return r
	end
	local pieces = { unpack(PIECES) }
	for _, slot in ipairs(tab.orderedSlots) do
		local c = weaponSet(slot.slotName)
		if c ~= "" and not slot.nodeId and hasSet(c) then pieces[#pieces + 1] = slot.slotName end
	end
	for _, s in ipairs(pieces) do
		local c = fit(tab, it, s)
		if c == true or (c and p.others) then names[#names + 1] = s; displaces[s] = c == "displaces" or nil end
	end
	for _, slot in ipairs(tab.orderedSlots) do
		if slot.nodeId and build.spec.allocNodes[slot.nodeId] and tab:IsItemValidForSlot(it, slot.slotName) then names[#names + 1] = slot.slotName end
	end
	if wornSlot and isValueInArray(names, wornSlot.slotName) then names = { wornSlot.slotName } end
	if p.slot then names, displaces = tab.slots[p.slot] and tab:IsItemValidForSlot(it, p.slot) and { p.slot } or {}, {} end -- a guide's second set goes only there
	for _, s in ipairs(names) do
		local slot = tab.slots[s]
		local old = slot.selItemId
		local current = old and old ~= 0 and tab.items[old]
		local charms = {} -- a belt with fewer charm slots takes charms off
		for i = 1, 6 do local c = tab.slots["Charm " .. i]; if c then charms[c] = { c.selItemId, c.active } end end
		local ok, err = pcall(equip, s, p.text)
		local d, touched = ok and measure(LIVE.want) or { error = clean(err) }, false
		if ok then d, touched = settle(s, d) end
		d.slot, d.current, d.jewel, d.displaces = s, current and clean(current.name) or nil, slot.nodeId and true or nil, displaces[s]
		r.results[#r.results + 1] = d
		local back = ok and not touched and not s:match("Weapon")
		if back then
			local n = slot.selItemId
			slot:SetSelItemId(old or 0)
			for c, v in pairs(charms) do
				if c.selItemId ~= v[1] and c ~= slot then
					c:SetSelItemId(v[1]); c.active = v[2]; tab.activeItemSet[c.slotName].active = v[2]
					if c.controls.activate then c.controls.activate.state = v[2] end
				end
			end
			if n ~= old and tab.items[n] then tab:DeleteItem(tab.items[n]) end
			tab:PopulateSlots(); frame()
			if slot.nodeId then -- a jewel may change the tree: only trusted if the build measures exactly the same
				local n = measure(LIVE.want)
				back = n.dps == LIVE.before.dps
				for k, v in pairs(LIVE.before.stats) do back = back and n.stats[k] == v end
			end
		end
		if not back then -- weapons touch gems: reload to be safe
			load(LIVE.p); tab = build.itemsTab
		end
	end
	-- Two weapon sets: only what changes the build matters; if none does, the first one counts
	local function change(d) return d.error or d.dps ~= LIVE.before.dps or d.stats.TotalEHP ~= LIVE.before.stats.TotalEHP or d.stats.SpiritUnreserved ~= LIVE.before.stats.SpiritUnreserved end
	local effect, two = false, false
	for _, d in ipairs(r.results) do
		if d.slot:match("^Weapon") then effect = effect or (not d.displaces and change(d)) and true or false; two = two or weaponSet(d.slot) ~= "" end
	end
	if two and not p.slot then
		local l = {}
		for _, d in ipairs(r.results) do
			if not d.slot:match("^Weapon") or change(d) or (not effect and weaponSet(d.slot) == "") then l[#l + 1] = d end
		end
		if #l > 0 then r.results = l end
	end
	return r
end
-- Support gems short of an attribute: how low the damage could go if the ones that matter most stopped
function OPS.worst(p)
	equip(p.slot, p.text)
	local d, before = measure(LIVE.want), {}
	for _, e in ipairs(LIVE.before.lacking) do before[e.id] = true end
	local worst = d.dps
	for _, e in ipairs(d.lacking) do
		if e.supports and not before[e.id] and (d.skill or d.parts) then
			local color, losses = ({ Str = 1, Dex = 2, Int = 3 })[e.attr], {}
			for _, g in ipairs(build.skillsTab.socketGroupList) do
				local gem = mainGem(g)
				local name = gem and clean(gem.gemData.name)
				if gem and g.enabled and (d.parts and LIVE.want.gems[name] or d.skill and d.skill.key:sub(1, #name + 1) == name .. "|") then
					for _, x in ipairs(g.gemList) do
						if x.enabled and x.gemData and x.gemData.grantedEffect.support and x.gemData.grantedEffect.color == color then
							x.enabled = false; build.skillsTab:ProcessSocketGroup(g); frame()
							losses[#losses + 1] = { x = x, g = g, dps = measure(LIVE.want).dps }
							x.enabled = true; build.skillsTab:ProcessSocketGroup(g)
						end
					end
				end
			end
			table.sort(losses, function(a, b) return a.dps < b.dps end)
			for n = 1, math.min(#losses, math.ceil(e.n / 5)) do losses[n].x.enabled = false; build.skillsTab:ProcessSocketGroup(losses[n].g) end -- each support asks for 5
			if #losses > 0 then frame(); worst = math.min(worst, measure(LIVE.want).dps) end
			for _, l in ipairs(losses) do l.x.enabled = true; build.skillsTab:ProcessSocketGroup(l.g) end
		end
	end
	local before = LIVE.before.dps
	load(LIVE.p)
	return { dps = d.dps, worst = worst, before = before }
end
-- Which lines explain the change: takes each one out of the new item, then out of the worn one, and measures. In short steps, so another item can cut in
local WHY, AFTER = nil, nil
function OPS.why(p)
	local tab = build.itemsTab
	if p.first then
		if WHY then load(LIVE.p); tab = build.itemsTab end
		local old = tab.items[tab.slots[p.slot].selItemId or 0]
		WHY = { slot = p.slot, probes = {}, r = {}, tag = p.tag }
		local function list(raw, isOld)
			local it, l = newItem(raw), {}
			for _, kind in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
				for n, ml in ipairs(it[kind] or {}) do
					local text = clean(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar))
					if it:CheckModLineVariant(ml) and not ml.extra and not ml.bonded and not text:match("^Grants Skill") and not text:match("^Bonded:") then l[#l + 1] = { raw = raw, kind = kind, n = n, text = text, old = isOld, own = kind ~= "explicitModLines" or nil } end
				end
			end
			return l
		end
		local new, worn = list(p.text), not p.alone and old and list(old:BuildRaw(), true) or {} -- alone: only the new item's lines, for the Market search
		if p.alone then -- a guide may list the base's own line with the others
			local function plain(s) return (s:gsub("%([%d%.%-]+%)", "#"):gsub("%d[%d%.]*", "#"):gsub("[%+%-]#", "#"):lower()) end
			for line in tostring(newItem(p.text).base.implicit or ""):gmatch("[^\r\n]+") do for _, x in ipairs(new) do if not x.own and plain(x.text) == plain(line) then x.own = true break end end end
		end
		for _, a in ipairs(new) do for _, b in ipairs(worn) do if not a.skip and not b.skip and a.text == b.text then a.skip, b.skip = true, true end end end -- the same line on both changes nothing
		for _, l in ipairs({ new, worn }) do for _, x in ipairs(l) do if not x.skip then WHY.probes[#WHY.probes + 1] = x end end end
		equip(p.slot, p.text); WHY.full = measure(LIVE.want)
		local it = newItem(p.text)
		WHY.base = (it.base.weapon or it.base.armour) and true or nil
		if WHY.full.dps == 0 and LIVE.before.dps > 0 then local n = {}; for _, x in ipairs(LIVE.before.parts or {}) do n[#n + 1] = x.name end; WHY.stops = LIVE.before.skill and LIVE.before.skill.name or table.concat(n, ", "); if WHY.full.stats.TotalEHP == LIVE.before.stats.TotalEHP then WHY.probes = {} end end
	end
	if not WHY or WHY.tag ~= p.tag then error("NO_WHY", 0) end
	local t0 = os.clock()
	while #WHY.probes > 0 and os.clock() - t0 < 0.3 do
		local x = table.remove(WHY.probes, 1)
		local it = newItem(x.raw)
		table.remove(it[x.kind], x.n); it:BuildModList()
		equip(WHY.slot, it)
		local d, base = measure(LIVE.want), x.old and LIVE.before or WHY.full
		WHY.r[#WHY.r + 1] = { text = x.text, old = x.old, own = x.own, dps = base.dps - d.dps, ehp = base.stats.TotalEHP - d.stats.TotalEHP }
	end
	if #WHY.probes > 0 then return { more = true } end
	local r = { lines = WHY.r, with = { dps = WHY.full.dps, ehp = WHY.full.stats.TotalEHP }, base = WHY.base, stops = WHY.stops, dps = WHY.full.dps - LIVE.before.dps, ehp = WHY.full.stats.TotalEHP - LIVE.before.stats.TotalEHP }
	AFTER = function() load(LIVE.p); WHY = nil end -- answers first, then puts the build back
	return r
end
-- What one more line would give: each entry (a line, or several split by \\n) is added to the character by itself, measured, and taken out
function OPS.try(p)
	local tab, r = build.configTab, {}
	local set = tab.configSets[tab.activeConfigSetId]
	set.customModsList = set.customModsList or {}
	local block = { title = "App", enabled = true, text = "" }
	table.insert(set.customModsList, block)
	for i, l in ipairs(p.lines) do
		block.text = l; tab:BuildModList(); frame()
		local ok, d = pcall(measure, LIVE.want, not l:find("Spirit"))
		r[i] = ok and { dps = d.dps, ehp = d.stats.TotalEHP, spectres = d.spectres } or {}
	end
	table.remove(set.customModsList); tab:BuildModList(); frame(); countSpectres()
	return { results = r }
end
function OPS.wornItems() -- what the user wears today, to show beside the guide
	local r, slots = {}, { unpack(PIECES) }
	for _, slot in ipairs(build.itemsTab.orderedSlots) do if weaponSet(slot.slotName) ~= "" and not slot.nodeId then slots[#slots + 1] = slot.slotName end end
	for _, s in ipairs(slots) do
		local slot = build.itemsTab.slots[s]
		local it = slot and slot.selItemId and build.itemsTab.items[slot.selItemId]
		if it and it.base then
			local l = {}
			for _, kind in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
				for _, ml in ipairs(it[kind] or {}) do
					if it:CheckModLineVariant(ml) then l[#l + 1] = clean(itemLib.applyRange(ml.line, ml.range or 0.5, ml.valueScalar)) end
				end
			end
			r[#r + 1] = { slot = s, name = clean(it.title or it.name), base = it.title and it.baseName or nil, unique = (it.rarity == "UNIQUE" or it.rarity == "RELIC") and true or false, rarity = it.rarity, type = artType(it.base), lines = l }
		end
	end
	return { items = r }
end
-- The passive tree, to draw it: where each point is, what it gives, and which ones the character has
function OPS.tree()
	local nodes = {}
	for id, n in pairs(build.spec.nodes) do
		if type(id) == "number" and n.x and n.type ~= "OnlyImage" then
			local l, lines = {}, {}
			for _, x in ipairs(n.linkedId or {}) do if x > id then l[#l + 1] = x end end
			for _, x in ipairs(n.sd or {}) do lines[#lines + 1] = clean(x) end
			nodes[#nodes + 1] = { id = id, key = n.stringId, x = math.floor(n.x), y = math.floor(n.y), name = clean(n.dn or ""), lines = lines, type = n.type, ascendancy = n.ascendancyName, quest = n.isQuestReward and true or nil, links = l, own = build.spec.allocNodes[id] and true or nil }
		end
	end
	return { nodes = nodes, ascendancy = build.spec.curAscendClassName }
end
-- The names of the guide's gems, and the skills the character uses with their supports
local function gemKey(id) return tostring(id or ""):match("([^/]+)$") end
local function gemName(d) return clean(d.name):gsub(": ?{0}", "") .. "" end
local BYKEY
local function byKeys()
	if not BYKEY then
		BYKEY = {}
		for id, d in pairs(data.gems) do BYKEY[gemKey(id)] = BYKEY[gemKey(id)] or d; BYKEY[gemKey(d.gameId)] = d end
	end
	return BYKEY
end
-- The character level a skill gem asks for at one gem level; without one, at its lowest uncut gem: where the skill unlocks. Supports have no level of their own in the data
local function unlockLevel(d, level)
	local l = d and not d.grantedEffect.support and (d.Tier or 0) > 0 and d.grantedEffect.levels[level or d.Tier]
	return l and l.levelRequirement and math.max(1, l.levelRequirement) or false
end
-- The uncut gem that makes a skill, and its lowest level. Persistent buffs come from Uncut Spirit Gems, and they are exactly the persistent skills of tiers 4, 8 and 14; persistent minions have other tiers and come from Uncut Skill Gems.
-- Spectre and Companion have no tier: they are what Bind Spectre and Tame Beast (both tier 7) turn into
local SPIRIT, BECOMES = { [4] = true, [8] = true, [14] = true }, { SkillGemSummonSpectre = "Bind Spectre", SkillGemSummonBeast = "Tame Beast" }
local function uncutOf(d)
	if not d or d.grantedEffect.support then return false end
	local from = BECOMES[gemKey(d.gameId)]; if from then return { kind = "skill", level = 7, from = from } end
	local tier = d.Tier or 0
	return tier > 0 and { kind = SPIRIT[tier] and d.tags.persistent and "spirit" or "skill", level = tier } or false
end
function OPS.gems(p)
	local byKey, names, unlocks, uncuts, mine = byKeys(), {}, {}, {}, {}
	for i, id in ipairs(p.ids) do names[i] = byKey[id] and gemName(byKey[id]) or false; unlocks[i] = unlockLevel(byKey[id]); uncuts[i] = uncutOf(byKey[id]) end
	for i, g in ipairs(build.skillsTab.socketGroupList) do
		local gem = mainGem(g)
		if gem and g.enabled and not PLANNED[g] and gem.gemData.gameId then
			local s, within = {}, {}
			local function skill(x) return { id = gemKey(x.gemData.gameId), name = gemName(x.gemData), level = x.level, asks = not g.source and unlockLevel(x.gemData, x.level) or nil, monster = isSpectre(x) and not untyped(x) and clean(data.minions[x.skillMinion].name) or nil, group = i, supports = s, granted = g.source and true or nil } end
			for _, x in ipairs(g.gemList) do if x.gemData and x.gemData.gameId and x.enabled then
				if x.gemData.grantedEffect.support then s[#s + 1] = { id = gemKey(x.gemData.gameId), name = gemName(x.gemData) } elseif x ~= gem then within[#within + 1] = skill(x) end
			end end
			local own = skill(gem)
			own.within = within -- skills inside this one, such as a curse in Blasphemy
			mine[#mine + 1] = own
		end
	end
	return { names = names, unlocks = unlocks, uncuts = uncuts, mine = mine }
end
-- One more gem on the character, measured and taken out: a support on a skill (in place of 'out'), or a whole skill with its supports. only: the skill with exactly these supports
function OPS.tryGem(p)
	local tab, byKey = build.skillsTab, byKeys()
	local function gem(key)
		local d = byKey[key]
		if not d then return end
		local level, levels = 1, d.grantedEffect.levels
		if not d.grantedEffect.support then for l = 2, 20 do if levels[l] and (levels[l].levelRequirement or 0) <= build.characterLevel then level = l end end end
		return { gemId = d.id, nameSpec = d.name, level = level, quality = 0, enabled = true, count = 1, enableGlobal1 = true, enableGlobal2 = true, corrupted = false }
	end
	local g, kept = p.group and tab.socketGroupList[p.group], nil
	if p.group then
		local new = {}
		for _, k in ipairs(type(p.add) == "table" and p.add or { p.add }) do new[#new + 1] = gem(k) end
		if not g or (#new == 0 and not p.only) or (p.only and #new < #p.add) then return { failed = true } end
		kept, g.gemList = g.gemList, {}
		if p.only then for _, x in ipairs(kept) do if not (x.gemData and x.gemData.grantedEffect.support) then g.gemList[#g.gemList + 1] = x end end
		else for _, x in ipairs(kept) do if not (p.out and x.gemData and gemKey(x.gemData.gameId) == p.out) then g.gemList[#g.gemList + 1] = x end end end
		for _, x in ipairs(new) do g.gemList[#g.gemList + 1] = x end
	else
		local new = gem(p.skill)
		if not new or byKey[p.skill].name:match("Spectre") or byKey[p.skill].name:match("^Companion") then return { failed = true } end -- the guide doesn't say which monster
		g = { label = "", enabled = true, gemList = { new }, mainActiveSkill = 1, mainActiveSkillCalcs = 1 }
		for _, k in ipairs(p.supports or {}) do local x = gem(k); if x then g.gemList[#g.gemList + 1] = x elseif p.only then return { failed = true } end end
		table.insert(tab.socketGroupList, g)
	end
	local ok, d = pcall(function() tab:ProcessSocketGroup(g); frame()
		local d = measure(not p.alone and LIVE.want or nil) -- alone: the rest of the damage isn't needed
		if p.only then d.own = 0; for _, h in ipairs(skills(nil, g)) do d.own = math.max(d.own, h.dps) end end -- the damage of this skill alone
		return d
	end)
	if kept then g.gemList = kept; tab:ProcessSocketGroup(g) else for i, x in ipairs(tab.socketGroupList) do if x == g then table.remove(tab.socketGroupList, i) break end end end -- not always the last one: an item may have added its own skill
	frame(); countSpectres()
	return ok and d or { failed = true }
end
function OPS.bases(p) -- the base type of each item of the guide, only if the game has it
	local r, known = {}, function(b) local l = b and data.itemBasesByName[b]; return l and l[1] and not l[1].hidden and b end
	for i, x in ipairs(p.items) do
		local base = known(x.base)
		if x.unique and not base then
			for _, l in pairs(data.uniques) do for _, raw in pairs(l) do
				if not base and type(raw) == "string" and raw:match("^%s*([^\r\n]+)") == x.name then for line in raw:gmatch("[^\r\n]+") do base = base or known(line) end end
			end end
		end
		r[i] = base or false
	end
	return { bases = r }
end
-- What the player can add to the loot filter: bases that drop as rares, and uniques with the base they have today
local NO_DROP = { ["One Hand Axe"] = true, ["Two Hand Axe"] = true, Claw = true, Flail = true, Flask = true, Charm = true, ["Fishing Rod"] = true, ["Prospero's Coin"] = true, ["Transcendent Limb"] = true }
-- For each item of the guide: which texts are runes of the game and what each one gives in that base, and the runes in the item the user wears there
local RUNES
function OPS.runes(p)
	if not RUNES then RUNES = {} for name in pairs(data.itemMods.Runes) do RUNES[name:lower()] = name end end
	local r, bases = {}, OPS.bases(p).bases
	for i, x in ipairs(p.items) do
		local known, slot = {}, build.itemsTab.slots[x.slot]
		for _, text in ipairs(x.texts) do
			local name = RUNES[text:lower()]
			if name then
				local effect = {}
				if bases[i] then pcall(function()
					local it = new("Item"):Item("Rarity: RARE\nX\n" .. bases[i])
					it.runes, it.itemSocketCount = { name }, 1
					it:UpdateRunes()
					for _, ml in ipairs(it.runeModLines) do if not ml.bonded then effect[#effect + 1] = clean(ml.line) end end
				end) end
				known[#known + 1] = { text = text:lower(), name = name, effect = table.concat(effect, ", ") }
			end
		end
		local it, worn = slot and slot.selItemId and build.itemsTab.items[slot.selItemId], nil
		if it and it.base then
			worn = { name = clean(it.title or it.name), sockets = it.itemSocketCount or 0, runes = {} }
			for _, n in ipairs(it.runes or {}) do if n ~= "None" then worn.runes[#worn.runes + 1] = n end end
		end
		r[i] = { known = known, worn = worn or false }
	end
	return { items = r }
end
function OPS.dropList()
	local bases, uniques, seen = {}, {}, {}
	local function known(b) local l = data.itemBasesByName[b]; return l and l[1] and not l[1].hidden and l[1] end
	for name, l in pairs(data.itemBasesByName) do
		if known(name) and not NO_DROP[l[1].type] and not name:match("^Runeforged ") and not name:match('[%("]') then bases[#bases + 1] = { base = name } end
	end
	for _, l in pairs(data.uniques) do for _, raw in pairs(l) do
		local name, base = type(raw) == "string" and raw:match("^%s*([^\r\n]+)"), nil
		if name then for line in raw:gmatch("[^\r\n]+") do line = line:gsub("^%b{}", ""):gsub("^%b{}", ""); if line ~= name and known(line) then base = line end end end -- old versions come first
		if base and not seen[name .. base] then seen[name .. base] = true; uniques[#uniques + 1] = { name = name, base = base } end
	end end
	table.sort(bases, function(a, b) return a.base < b.base end); table.sort(uniques, function(a, b) return a.name .. a.base < b.name .. b.base end)
	return { bases = bases, uniques = uniques }
end
function OPS.unique(p) -- text of a unique item by name, with average values
	for _, list in pairs(data.uniques) do
		for _, raw in pairs(list) do
			if type(raw) == "string" and raw:match("^%s*([^\r\n]+)") == p.name then return { text = "Rarity: UNIQUE\n" .. raw:gsub("^%s+", "") } end
		end
	end
	return {}
end
function OPS.equip(p) -- the user equipped the item in game: returns the build with it
	if not LIVE then error("NO_BUILD", 0) end
	equip(p.slot, p.text)
	local l = build.skillsTab.socketGroupList -- only what the character has is saved
	for i = #l, 1, -1 do if PLANNED[l[i]] then table.remove(l, i) end end
	for _, gem in ipairs(spectreGems()) do local o = ORIGINAL[gem]; if o then gem.skillMinion, gem.skillMinionCalcs = o[1], o[2] end end
	return { xml = build:SaveDB("app") }
end
function OPS.verify() -- measures the loaded build again (tests)
	return { before = LIVE.before, now = measure(LIVE.want) }
end
function OPS.text(p) -- text of the item worn in a slot (tests)
	local s = build.itemsTab.slots[p.slot]
	local it = s and s.selItemId and build.itemsTab.items[s.selItemId]
	return { text = it and it:BuildRaw() or nil }
end

collectgarbage("setpause", 130) -- cleans up sooner than usual: about a third less memory beside the game, for about 10% more time
emit(json.encode({ ready = true, version = launch.versionNumber }))
for line in io.stdin:lines() do
	local req = json.decode(line)
	if req then
		local ok, r = xpcall(function()
			if WHY and req.op ~= "why" then WHY = nil; if req.op ~= "load" then load(LIVE.p) end end
			return (OPS[req.op] or error("unknown op"))(req) end,
			function(e) return clean(e) .. "\n" .. debug.traceback("", 2):sub(1, 900) end)
		emit(json.encode({ id = req.id, ok = ok, r = ok and r or nil, error = not ok and r or nil }))
		if not ok and req.op ~= "load" and LIVE and not r:match("^[A-Z_]+\n") then AFTER = function() WHY = nil; load(LIVE.p) end end -- it broke halfway: what was being tried may still be on. The app's own codes come before anything is touched
		if AFTER then local f = AFTER; AFTER = nil; f() end
	end
end
