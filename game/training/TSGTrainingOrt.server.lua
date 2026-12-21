--[[
  Train Sim Germany – Einlass-Kontrolle im SUB-GAME (Trainings-Ort)
  Script in ServerScriptService des Sub-Games (Name: TSGTrainingOrt). Nur in Sub-Games, NICHT im Hauptspiel.

  Wer aus dem Hauptspiel zum Training teleportiert wird, bringt ein Einmal-Ticket mit (TeleportData.TSGTicket).
  Dieses Skript fragt das Backend (/api/game/training/einlass), ob das Ticket echt ist:
    • nur für genau diesen Spieler, nur 5 Minuten gültig, nur einmal benutzbar
    • gefälschte oder kopierte Teleport-Daten werden so abgelehnt
  Ohne Ticket dürfen nur die Leitung und die eingetragenen Supervisors eines laufenden Trainings bleiben
  (sofern NurTraining = true). Wer nicht darf, wird ins Hauptspiel zurückgeschickt.

  Damit die Webseite weiß, dass die Leitung HIER ist, muss im Sub-Game auch TSGAppSync laufen
  (game/TSGAppSync.server.lua, mit derselben HauptspielPlaceId).
]]

local GroupService = game:GetService("GroupService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")

-- ===== Einstellungen =====
local CONFIG = {
	Backend = "https://tsg-backend.lorismziray01.workers.dev", -- wie in assets/js/config.js → api
	SecretName = "tsg_game_key", -- Secret mit dem Wert von GAME_API_KEY
	GruppenId = 33684346,
	HauptspielPlaceId = 140440792597921,
	-- true  = dieses Sub-Game ist NUR für Trainings: ohne gültiges Ticket (und nicht Leitung/Supervisor) → zurück
	-- false = jeder darf hier sein; ein Ticket wird nur geprüft, wenn eines mitgebracht wird
	NurTraining = true,
}

-- ===== Verbindung zum Backend =====
local auth
local function anfrage(pfad, daten)
	if not auth then
		local ok, secret = pcall(function()
			return HttpService:GetSecret(CONFIG.SecretName)
		end)
		if not ok then
			warn("[TSG] Trainings-Ort: Secret „" .. CONFIG.SecretName .. "“ fehlt (Game Settings → Security → Secrets)")
			return nil
		end
		auth = secret:AddPrefix("Bearer ")
	end
	local ok, res = pcall(function()
		return HttpService:RequestAsync({
			Url = CONFIG.Backend .. pfad,
			Method = "POST",
			Headers = { ["Content-Type"] = "application/json", ["Authorization"] = auth },
			Body = HttpService:JSONEncode(daten),
		})
	end)
	if not ok or not res.Success then
		return nil
	end
	local ok2, body = pcall(HttpService.JSONDecode, HttpService, res.Body)
	return ok2 and type(body) == "table" and body or nil
end

-- Rang-Kürzel aus der Gruppe („[QD] Qualified Driver“ → „QD“), nicht in der Gruppe = „G“
local function kuerzel(player)
	local ok, rolle = pcall(function()
		return player:GetRoleInGroup(CONFIG.GruppenId)
	end)
	if not ok or type(rolle) ~= "string" or rolle == "Guest" then
		return "G"
	end
	return rolle:match("^%s*%[%s*([^%]]-)%s*%]") or rolle
end

-- Zurück ins Hauptspiel (falls das nicht klappt: vom Server entfernen)
local function zurueck(player, grund)
	warn("[TSG] Trainings-Ort: " .. player.Name .. " abgewiesen (" .. tostring(grund) .. ")")
	local ok = pcall(TeleportService.TeleportAsync, TeleportService, CONFIG.HauptspielPlaceId, { player })
	if not ok then
		player:Kick("You do not have access to this training.")
	end
end

local function pruefen(player)
	local ok, daten = pcall(function()
		return player:GetJoinData()
	end)
	local td = ok and type(daten) == "table" and daten.TeleportData or nil
	local ticket = type(td) == "table" and type(td.TSGTicket) == "string" and td.TSGTicket or nil
	if not ticket and not CONFIG.NurTraining then
		return -- normales Spielen im Sub-Game
	end
	local res = anfrage("/api/game/training/einlass", {
		userId = tostring(player.UserId),
		name = player.Name,
		rang = kuerzel(player),
		ticket = ticket,
		placeId = game.PlaceId,
	})
	if not res then
		-- Backend nicht erreichbar: im Zweifel nicht hineinlassen (sicher), außer in Studio
		if RunService:IsStudio() then
			return
		end
		return zurueck(player, "backend")
	end
	if res.ok then
		-- Für eigene Skripte: wer gehört zu welchem Training (z. B. Abzeichen, Teams)
		player:SetAttribute("TSG_Training", res.titel)
		player:SetAttribute("TSG_TrainingId", res.trainingId)
		player:SetAttribute("TSG_TrainingRolle", res.rolle or "teilnehmer")
		return
	end
	zurueck(player, res.grund)
end

Players.PlayerAdded:Connect(function(player)
	pruefen(player)
end)
for _, player in ipairs(Players:GetPlayers()) do
	task.spawn(pruefen, player)
end
