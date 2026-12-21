--[[
  Train Sim Germany – Bildschirm „Teleport to <Training> is being prepared“
  LocalScript in StarterPlayer.StarterPlayerScripts (Name: TSGTrainingTeleport)

  Der Server (ServerScriptService.TSGTraining) schickt über ReplicatedStorage.TSGTraining.Teleport:
    { Status = "vorbereiten" | "teleport" | "fehler", Text = "…", Titel = "Qualified Driver Training" }
  Dieses Skript zeigt dazu einen ruhigen, dunklen Bildschirm mit DB-Rot. Bei einem Fehler erscheint ein
  „Close“-Knopf, sonst bleibt der Bildschirm bis zum Teleport stehen.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local spieler = Players.LocalPlayer
local ordner = ReplicatedStorage:WaitForChild("TSGTraining")
local rTeleport = ordner:WaitForChild("Teleport")

-- ===== Farben (wie auf der Webseite) =====
local ROT = Color3.fromHex("#EC0016")
local DUNKEL = Color3.fromHex("#131418")
local KARTE = Color3.fromHex("#1F2421")
local GRAU = Color3.fromHex("#AFB4BB")
local WEISS = Color3.new(1, 1, 1)

-- ===== Bildschirm bauen =====
local gui = Instance.new("ScreenGui")
gui.Name = "TSGTrainingTeleport"
gui.IgnoreGuiInset = true
gui.ResetOnSpawn = false
gui.DisplayOrder = 100
gui.Enabled = false
gui.Parent = spieler:WaitForChild("PlayerGui")

local hintergrund = Instance.new("Frame")
hintergrund.Size = UDim2.fromScale(1, 1)
hintergrund.BackgroundColor3 = DUNKEL
hintergrund.BackgroundTransparency = 0.08
hintergrund.Parent = gui

local karte = Instance.new("Frame")
karte.AnchorPoint = Vector2.new(0.5, 0.5)
karte.Position = UDim2.fromScale(0.5, 0.5)
karte.Size = UDim2.new(0, 460, 0, 220)
karte.BackgroundColor3 = KARTE
karte.Parent = hintergrund
Instance.new("UICorner", karte).CornerRadius = UDim.new(0, 14)
local groesse = Instance.new("UISizeConstraint", karte)
groesse.MaxSize = Vector2.new(460, 260)
local skala = Instance.new("UIScale", karte)

-- Roter Balken oben (wie die Karten auf der Webseite)
local balken = Instance.new("Frame")
balken.Size = UDim2.new(1, 0, 0, 5)
balken.BackgroundColor3 = ROT
balken.BorderSizePixel = 0
balken.Parent = karte
Instance.new("UICorner", balken).CornerRadius = UDim.new(0, 3)

local function text(name, groesseText, farbe, y, hoehe, schrift)
	local l = Instance.new("TextLabel")
	l.Name = name
	l.BackgroundTransparency = 1
	l.Position = UDim2.new(0, 28, 0, y)
	l.Size = UDim2.new(1, -56, 0, hoehe)
	l.Font = schrift or Enum.Font.GothamMedium
	l.TextSize = groesseText
	l.TextColor3 = farbe
	l.TextWrapped = true
	l.TextXAlignment = Enum.TextXAlignment.Left
	l.TextYAlignment = Enum.TextYAlignment.Top
	l.Parent = karte
	return l
end
local dachzeile = text("Dachzeile", 13, ROT, 26, 18, Enum.Font.GothamBold)
dachzeile.Text = "TRAINING"
local titel = text("Titel", 24, WEISS, 50, 64, Enum.Font.GothamBold)
local hinweis = text("Hinweis", 15, GRAU, 120, 44)

-- Fortschritt: schmaler roter Streifen, der hin und her läuft
local spur = Instance.new("Frame")
spur.Position = UDim2.new(0, 28, 1, -36)
spur.Size = UDim2.new(1, -56, 0, 4)
spur.BackgroundColor3 = Color3.fromHex("#33383A")
spur.BorderSizePixel = 0
spur.ClipsDescendants = true
spur.Parent = karte
Instance.new("UICorner", spur).CornerRadius = UDim.new(1, 0)
local lauf = Instance.new("Frame")
lauf.Size = UDim2.new(0.3, 0, 1, 0)
lauf.Position = UDim2.new(-0.3, 0, 0, 0)
lauf.BackgroundColor3 = ROT
lauf.BorderSizePixel = 0
lauf.Parent = spur
Instance.new("UICorner", lauf).CornerRadius = UDim.new(1, 0)
local laufTween = TweenService:Create(lauf, TweenInfo.new(1.1, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1), { Position = UDim2.new(1, 0, 0, 0) })

-- „Close“ bei Fehlern
local schliessen = Instance.new("TextButton")
schliessen.AnchorPoint = Vector2.new(1, 1)
schliessen.Position = UDim2.new(1, -28, 1, -22)
schliessen.Size = UDim2.new(0, 110, 0, 36)
schliessen.BackgroundColor3 = ROT
schliessen.Font = Enum.Font.GothamBold
schliessen.TextSize = 15
schliessen.TextColor3 = WEISS
schliessen.Text = "Close"
schliessen.AutoButtonColor = true
schliessen.Visible = false
schliessen.Parent = karte
Instance.new("UICorner", schliessen).CornerRadius = UDim.new(0, 8)
schliessen.Activated:Connect(function()
	gui.Enabled = false
	laufTween:Cancel()
end)

-- Auf kleinen Bildschirmen (Handy) die Karte verkleinern
local function anpassen()
	local kamera = workspace.CurrentCamera
	local breite = kamera and kamera.ViewportSize.X or 1000
	skala.Scale = math.clamp((breite - 32) / 460, 0.6, 1)
end
anpassen()
if workspace.CurrentCamera then
	workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(anpassen)
end

-- ===== Meldungen vom Server =====
local letzterTitel = nil
rTeleport.OnClientEvent:Connect(function(m)
	if type(m) ~= "table" then
		return
	end
	if type(m.Titel) == "string" and m.Titel ~= "" then
		letzterTitel = m.Titel
	end
	local name = letzterTitel or "the training"
	gui.Enabled = true
	if m.Status == "fehler" then
		dachzeile.Text = "TELEPORT NOT POSSIBLE"
		titel.Text = name
		hinweis.Text = tostring(m.Text or "")
		schliessen.Visible = true
		spur.Visible = false
		laufTween:Cancel()
		return
	end
	dachzeile.Text = m.Status == "teleport" and "TELEPORTING" or "PLEASE WAIT"
	titel.Text = "Teleport to " .. name .. " is being prepared"
	hinweis.Text = tostring(m.Text or "")
	schliessen.Visible = false
	spur.Visible = true
	laufTween:Play()
end)
