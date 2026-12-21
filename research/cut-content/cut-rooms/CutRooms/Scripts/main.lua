-- CutRooms: open Returnal's cut rooms, maps that are in the PC game's files but that no shipped layout
-- places. UE4SS Lua mod, 0.1.0 (21 Dec 2026), not tested in game yet.
--
-- The list: the rooms workbook (research/rooms/rooms.xlsx, Rooms sheet) has 80 rooms with "In shipped
-- layouts" = no. Only 16 of their maps are in the paks; the other 64 cannot be opened. Of those 16, two
-- are left out: NM_Theia_00 (the Theia fight; use TheiaFight) and DM_Corridor_01 (crashed the game in
-- its travel-failure handler when it was opened during the research). Each room's sublevels come from its META_*
-- file (LOD levels left out), and the light from its biome's global sublevels (BC_* GlobalSublevels).
--
--   F8           next room          Shift+F8   previous room          F9   back to base
--   cutroom      list the rooms     cutroom <number or name>          cutroom base
--
-- Opening a room uses `open <map>` (through UKismetSystemLibrary::ExecuteConsoleCommand). Once the
-- room's world is up, the mod loads the room's sublevels and its biome's sky and atmosphere into it as
-- level instances at the origin. A death in a cut room sends you back to base (`open
-- /Game/Maps/System/Boot`, the map the whole game runs in), as TheiaFight 0.2.0 does: the game's own
-- restart does nothing in a map opened this way. The mod writes no files and changes no save data.

local UEHelpers = require("UEHelpers")

local TAG = "[CutRooms]"
local BOOT_MAP = "/Game/Maps/System/Boot"

-- Global sublevels of the biome configs (BC_AlienForest, BC_IceComplex, BC_CrimsonDesert, BC_Nightmare).
local LIGHT = {
    AF = { "/Game/Maps/Global/AF_WorldAtmosphere", "/Game/Maps/AlienForest/AF_Sky" },
    IC = { "/Game/Maps/Global/IC_WorldAtmosphere" },
    CD = { "/Game/Maps/Global/CD_WorldAtmosphere" },
    NM = { "/Game/Maps/Global/AF_WorldAtmosphere" },
}

local ROOMS = {
    { Name = "AF_Showpiece_Large_04", Map = "/Game/Maps/AlienForest/SharedSpecials/Setpieces/Showpiece/AF_Showpiece_Large_04", Light = "AF", Levels = { "/Game/Maps/AlienForest/SharedSpecials/Setpieces/Showpiece/AF_Showpiece_Large_04_NeverLOD" },
      Note = "Overgrown Ruins showpiece: an exterior setpiece the layouts never place" },
    { Name = "AF_Showpiece_Small_02", Map = "/Game/Maps/AlienForest/SharedSpecials/Setpieces/Showpiece/AF_Showpiece_Small_02", Light = "AF", Levels = {  },
      Note = "Overgrown Ruins showpiece: an exterior setpiece the layouts never place" },
    { Name = "AF_Showpiece_Small_04", Map = "/Game/Maps/AlienForest/SharedSpecials/Setpieces/Showpiece/AF_Showpiece_Small_04", Light = "AF", Levels = {  },
      Note = "Overgrown Ruins showpiece: an exterior setpiece the layouts never place" },
    { Name = "IC_AscendingEnd_00", Map = "/Game/Maps/IceComplex/CrimsonLevels_IceVersions/IC_AscendingEnd_00", Light = "IC", Levels = {  },
      Note = "Fractured Wastes version of a Crimson Wastes room (folder CrimsonLevels_IceVersions)" },
    { Name = "IC_CaveEnd_00", Map = "/Game/Maps/IceComplex/CrimsonLevels_IceVersions/IC_CaveEnd_00", Light = "IC", Levels = {  },
      Note = "Fractured Wastes version of a Crimson Wastes room (folder CrimsonLevels_IceVersions)" },
    { Name = "IC_EaglesNest_Cave_00", Map = "/Game/Maps/IceComplex/CrimsonLevels_IceVersions/IC_EaglesNest_Cave_00", Light = "IC", Levels = {  },
      Note = "Fractured Wastes version of a Crimson Wastes eagle nest (folder CrimsonLevels_IceVersions)" },
    { Name = "IC_Proto_Branch_Bonus", Map = "/Game/Maps/IceComplex/IC_Proto_Branch_Bonus", Light = "IC", Levels = {  },
      Note = "Fractured Wastes prototype bonus room" },
    { Name = "WindTest_MN", Map = "/Game/Maps/PrototypeCD/WindTest_MN", Light = "CD", Levels = {  },
      Note = "Crimson Wastes prototype: a wind test" },
    { Name = "DM_Start_01", Map = "/Game/Maps/DebugMinimal/DM_Start_01", Light = nil, Levels = { "/Game/Maps/DebugMinimal/DM_Start_01_BootLayer_01_Transient", "/Game/Maps/DebugMinimal/DM_Start_01_BootLayer_00", "/Game/Maps/DebugMinimal/DM_Start_01_NeverLod" },
      Note = "Debug Minimal: the test biome's start room" },
    { Name = "DM_Corridor_02", Map = "/Game/Maps/DebugMinimal/DM_Corridor_02", Light = nil, Levels = { "/Game/Maps/DebugMinimal/DM_Corridor_02_NeverLod" },
      Note = "Debug Minimal: a test corridor" },
    { Name = "AF_Vista_06_Benchmark", Map = "/Game/Maps/Benchmark/AF_Vista_06_Benchmark", Light = nil, Levels = { "/Game/Maps/Benchmark/AF_Benchmark_Audio", "/Game/Maps/Benchmark/AF_Benchmark_Camera", "/Game/Maps/Benchmark/AF_Benchmark_Houdini", "/Game/Maps/Benchmark/AF_Benchmark_Lighting", "/Game/Maps/Benchmark/AF_Benchmark_SetDressing", "/Game/Maps/Benchmark/AF_Benchmark_Themes", "/Game/Maps/Benchmark/AF_Benchmark_VFX", "/Game/Maps/AlienForest/AF_Sky", "/Game/Maps/Benchmark/AF_WorldAtmosphere_Benchmark", "/Game/Maps/Benchmark/AF_Benchmark_NeverLOD" },
      Note = "the PC benchmark's vista scene" },
    { Name = "AF_Benchmark_Boot", Map = "/Game/Maps/Benchmark/AF_Benchmark_Boot", Light = nil, Levels = {  },
      Note = "the PC benchmark's boot map" },
    { Name = "NM_Start_Cine", Map = "/Game/Maps/Nightmare/NM_Start_Cine", Light = "NM", Levels = { "/Game/Maps/Nightmare/NM_Start_BootLayer" },
      Note = "Nightmare: the ending set (may play the ending and credits)" },
    { Name = "NM_Theia_Cine", Map = "/Game/Maps/Nightmare/NM_Theia_Cine", Light = "NM", Levels = {  },
      Note = "Nightmare: the bridge ending with Theia in it (plays the ending and credits)" },
}

for _, R in ipairs(ROOMS) do R.World = "/" .. R.Name .. "." .. R.Name end

-- Ar is the console's output device for one command: write to it only inside the command handler.
local function Out(Ar, Message)
    print(TAG .. " " .. Message .. "\n")
    if type(Ar) == "userdata" and Ar:type() == "FOutputDevice" then
        Ar:Log(TAG .. " " .. Message)
    end
end

local function Valid(Object)
    return Object ~= nil and type(Object) == "userdata" and Object:IsValid()
end

local function FullName(Object)
    local Ok, Name = pcall(function() return Object:GetFullName() end)
    if Ok and Name then return Name end
    return "?"
end

local function Now()
    local Ok, T = pcall(function() return os.time() end)
    return Ok and T or 0
end

local function WorldName()
    local World = UEHelpers.GetWorld()
    return Valid(World) and FullName(World) or ""
end

-- The cut room you are in, if any.
local function CurrentRoom()
    local W = WorldName()
    for i, R in ipairs(ROOMS) do
        if W:find(R.World, 1, true) then return i, R end
    end
    return nil, nil
end

local function LoadLevel(Level)
    local Controller = UEHelpers.GetPlayerController()
    local Streaming = StaticFindObject("/Script/Engine.Default__LevelStreamingDynamic")
    if not Valid(Controller) or not Valid(Streaming) then
        Out(nil, "no player controller or LevelStreamingDynamic; " .. Level .. " was not loaded")
        return
    end
    local Out1 = {}
    local Ok, Instance = pcall(function()
        return Streaming:LoadLevelInstance(Controller, Level, { X = 0, Y = 0, Z = 0 }, { Pitch = 0, Yaw = 0, Roll = 0 }, Out1)
    end)
    Out(nil, string.format("LoadLevelInstance(%s) -> ok=%s instance=%s", Level, tostring(Ok), Valid(Instance) and FullName(Instance) or tostring(Instance)))
end

local function LoadRoomLevels(R)
    for _, Level in ipairs(R.Levels) do LoadLevel(Level) end
    if R.Light then
        for _, Level in ipairs(LIGHT[R.Light]) do LoadLevel(Level) end
    end
end

-- One map load at a time. A load counts as under way from `open` until the new world is up (at most
-- 30 s), and the next one waits 10 s more: reopening a map right after another load crashed the
-- engine's loader in the Theia tests.
local LoadStarted = nil
local LastLoaded = 0
local Generation = 0
local Current = 0

local function Busy()
    if LoadStarted and Now() - LoadStarted < 30 then
        Out(nil, "a map is still loading; try again in a moment")
        return true
    end
    if Now() - LastLoaded < 10 then
        Out(nil, "the last map has just loaded; try again in a few seconds")
        return true
    end
    return false
end

local function Open(Map)
    local Controller = UEHelpers.GetPlayerController()
    local Kismet = StaticFindObject("/Script/Engine.Default__KismetSystemLibrary")
    if not Valid(Controller) or not Valid(Kismet) then
        Out(nil, "no player controller or KismetSystemLibrary; " .. Map .. " was not opened")
        return false
    end
    local Ok, Err = pcall(function() Kismet:ExecuteConsoleCommand(Controller, "open " .. Map, Controller) end)
    Out(nil, "open " .. Map .. ": " .. tostring(Ok) .. (Ok and "" or (" " .. tostring(Err))))
    return Ok
end

-- Polls every 0.25 s, up to 30 s, until the current world's name contains Needle.
local function WaitForWorld(Needle, Mine, Tries, OnReady)
    ExecuteWithDelay(250, function()
        ExecuteInGameThread(function()
            if Mine ~= Generation then return end
            if WorldName():find(Needle, 1, true) then
                OnReady()
                return
            end
            if Tries <= 0 then
                Out(nil, "gave up waiting for " .. Needle)
                LoadStarted = nil
                return
            end
            WaitForWorld(Needle, Mine, Tries - 1, OnReady)
        end)
    end)
end

local function OpenRoom(i)
    local R = ROOMS[i]
    if not R or Busy() then return end
    Current = i
    Generation = Generation + 1
    LoadStarted = Now()
    local Mine = Generation
    Out(nil, string.format("room %d of %d: %s, %s", i, #ROOMS, R.Name, R.Note))
    if not Open(R.Map) then
        LoadStarted = nil
        return
    end
    WaitForWorld(R.World, Mine, 120, function()
        LoadStarted = nil
        LastLoaded = Now()
        ExecuteWithDelay(3000, function()
            ExecuteInGameThread(function()
                if Mine ~= Generation then return end
                LoadRoomLevels(R)
            end)
        end)
    end)
end

local function GoToBase()
    if Busy() then return end
    Generation = Generation + 1
    LoadStarted = Now()
    local Mine = Generation
    if not Open(BOOT_MAP) then
        LoadStarted = nil
        return
    end
    WaitForWorld("/Boot.Boot", Mine, 120, function()
        LoadStarted = nil
        LastLoaded = Now()
    end)
end

local function Step(Delta)
    local i = CurrentRoom() or Current
    i = ((i - 1 + Delta) % #ROOMS) + 1
    OpenRoom(i)
end

-- Death in a cut room: about 0.5 s after it the game calls OnDismissGameOver itself; 1.5 s later the
-- mod goes to base. A fallback fires 6 s after the death if that call does not come.
local Dying = false

local function OnDeath()
    if Dying then return end
    Dying = true
    local Mine = Generation
    Out(nil, "you died in a cut room")
    ExecuteWithDelay(6000, function()
        ExecuteInGameThread(function()
            Dying = false
            if Mine ~= Generation or LoadStarted then return end
            Out(nil, "no restart call from the game 6 s after the death; going to base")
            GoToBase()
        end)
    end)
end

-- The game's classes don't exist yet when UE4SS starts mods, and a failed RegisterHook stops the
-- script, so these hooks are registered on the first pawn restart, each in pcall.
local GameHooksDone = false
local function RegisterGameHooks()
    if GameHooksDone then return end
    GameHooksDone = true
    local OkDeath, ErrDeath = pcall(RegisterHook, "/Script/Returnal.TouristPlayerController:HandlePlayerDeath", function(Context, DamagedActor, DamageEvent)
        if CurrentRoom() then OnDeath() end
    end)
    Out(nil, "hook HandlePlayerDeath: " .. tostring(OkDeath) .. (OkDeath and "" or (" " .. tostring(ErrDeath))))
    local OkDismiss, ErrDismiss = pcall(RegisterHook, "/Script/Returnal.TouristPlayerController:OnDismissGameOver", function(Context, RestartGame)
        if CurrentRoom() then
            Out(nil, "the game called OnDismissGameOver in a cut room; going to base in 1.5 s")
            ExecuteWithDelay(1500, function() ExecuteInGameThread(function() GoToBase() end) end)
        end
    end)
    Out(nil, "hook OnDismissGameOver: " .. tostring(OkDismiss) .. (OkDismiss and "" or (" " .. tostring(ErrDismiss))))
end

local OkRestartHook, ErrRestartHook = pcall(RegisterHook, "/Script/Engine.PlayerController:ClientRestart", function(Context, NewPawn)
    RegisterGameHooks()
end)
if not OkRestartHook then Out(nil, "hook ClientRestart failed: " .. tostring(ErrRestartHook)) end

local function FindRoom(Text)
    local n = tonumber(Text)
    if n and ROOMS[n] then return n end
    for i, R in ipairs(ROOMS) do
        if R.Name:lower() == Text:lower() then return i end
    end
    return nil
end

RegisterConsoleCommandHandler("cutroom", function(FullCommand, Parameters, Ar)
    local Arg = Parameters[1]
    if not Arg then
        for i, R in ipairs(ROOMS) do Out(Ar, string.format("%2d  %-24s %s", i, R.Name, R.Note)) end
        Out(Ar, "cutroom <number or name> opens one; cutroom base goes back to base; F8 / Shift+F8 step through them")
        return true
    end
    if Arg:lower() == "base" then
        if not CurrentRoom() then
            Out(Ar, "you are not in a cut room")
            return true
        end
        Out(Ar, "going back to base")
        ExecuteInGameThread(function() GoToBase() end)
        return true
    end
    local i = FindRoom(Arg)
    if not i then
        Out(Ar, "no cut room called " .. Arg .. "; type cutroom for the list")
        return true
    end
    Out(Ar, "opening " .. ROOMS[i].Name)
    ExecuteInGameThread(function() OpenRoom(i) end)
    return true
end)

RegisterKeyBind(Key.F8, function() ExecuteInGameThread(function() Step(1) end) end)
RegisterKeyBind(Key.F8, { ModifierKey.SHIFT }, function() ExecuteInGameThread(function() Step(-1) end) end)
-- F9 only leaves a cut room: opening Boot during a normal run would restart the game's boot flow.
RegisterKeyBind(Key.F9, function()
    ExecuteInGameThread(function()
        if CurrentRoom() then GoToBase() else Out(nil, "F9: you are not in a cut room") end
    end)
end)

print(TAG .. " 0.1.0 loaded: " .. #ROOMS .. " rooms. F8 / Shift+F8 step through them, F9 back to base, 'cutroom' lists them\n")
