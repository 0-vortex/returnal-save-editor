-- SuspendInfo 0.1.0 (23 Dec 2026): prints what Returnal's suspend-and-resume system holds right now.
--
-- It only reads: it calls the game's own getters and prints. No hooks, no keys, no files, no save or
-- flag writes. The reading it rests on is research/reverse-engineering/README.md, RE-078.
--
--   suspend_info    console command; prints, and changes nothing
--
-- What it prints, each from the running game:
--   * the validity save as the game holds it in memory (USusResValidSaveGame): the valid flag, the
--     failed-resume count and the two version numbers. A launch resumes only with the flag set, a
--     count under 2 and equal versions.
--   * the suspend save's biome config, layout path and seed (USusResSaveGame). A launch resumes only
--     with a biome config there.
--   * whether a resume point can be made at this moment, and the game's own reasons when it cannot
--     (UTouristGameplayStatics::CanResumePointBeCreated, the function the pause menu asks).
--   * whether this cycle was resumed, the auto-save mode, the boot mode and the biome state.
--   * on the boot screen: whether the developer menu's Resume button is hidden.
--
-- Not called on purpose: USuspendAndResume::CanResumeWithInitialPayload. It reads the suspend save's
-- biome config without checking that there is one.

local UEHelpers = require("UEHelpers")

local TAG = "[SuspendInfo]"
local VERSION = "0.1.0"

local BOOT_MODES = { [0] = "SingleRoomPIE", [1] = "Shelter", [2] = "FastBoot" }
local VISIBILITY = { [0] = "Visible", [1] = "Collapsed", [2] = "Hidden", [3] = "HitTestInvisible", [4] = "SelfHitTestInvisible" }

local function Out(Ar, Message)
    print(TAG .. " " .. Message .. "\n")
    if type(Ar) == "userdata" and Ar:type() == "FOutputDevice" then
        Ar:Log(TAG .. " " .. Message)
    end
end

local function Valid(Object)
    return Object ~= nil and type(Object) == "userdata" and Object:IsValid()
end

-- The value F returns, or nil and the error text.
local function Try(F)
    local Ok, Value = pcall(F)
    if Ok then return Value, nil end
    return nil, tostring(Value)
end

-- An FString, FName or FText as a Lua string; anything else through tostring.
local function Text(Value)
    if type(Value) == "userdata" then
        local Ok, S = pcall(function() return Value:ToString() end)
        if Ok and S ~= nil then return tostring(S) end
    end
    return tostring(Value)
end

local function Label(Table, Value)
    local Number = tonumber(Value)
    if Number == nil then return tostring(Value) end
    return string.format("%d (%s)", Number, Table[Number] or "?")
end

-- The entries of a game array (or of a Lua table, if UE4SS already made one) as strings.
local function Items(Array)
    local List = {}
    if type(Array) == "table" then
        for _, V in ipairs(Array) do List[#List + 1] = Text(V) end
    elseif Array ~= nil then
        for i = 1, Array:GetArrayNum() do List[#List + 1] = Text(Array[i]) end
    end
    return List
end

-- The first live object of one of these classes, or nil.
local function First(...)
    for _, ClassName in ipairs({ ... }) do
        local Object = FindFirstOf(ClassName)
        if Valid(Object) then return Object end
    end
    return nil
end

local function ValiditySave(Ar, Statics, Controller)
    local Save, Problem = Try(function() return Statics:GetSusResValidSaveGame(Controller) end)
    if not Valid(Save) then
        Out(Ar, "validity save: none in memory" .. (Problem and (" (" .. Problem .. ")") or ""))
        return
    end
    local Parts = {}
    for _, Name in ipairs({ "bSuspendAndResumeDataValid", "ResumeFailureCount", "SusResSaveVersion", "CurrentSusResSaveVersion" }) do
        local Value, Error = Try(function() return Save[Name] end)
        Parts[#Parts + 1] = Name .. "=" .. (Error and ("unreadable: " .. Error) or tostring(Value))
    end
    Out(Ar, "validity save in memory: " .. table.concat(Parts, ", "))
end

-- The suspend save's biome config, layout path and seed, as held in memory. A launch resumes only
-- if there is a biome config.
local function SuspendSave(Ar, Statics, Controller)
    local Save, Problem = Try(function() return Statics:GetSusResSaveGame(Controller) end)
    if not Valid(Save) then
        Out(Ar, "suspend save: none in memory" .. (Problem and (" (" .. Problem .. ")") or ""))
        return
    end
    local Data, DataError = Try(function() return Save.SuspendAndResumeData.BiomeTransitionData end)
    if Data == nil then
        Out(Ar, "suspend save in memory: BiomeTransitionData unreadable (" .. tostring(DataError) .. ")")
        return
    end
    local Config = Try(function() return Data.BiomeConfig end)
    local ConfigName = "none"
    if Valid(Config) then ConfigName = Try(function() return Config:GetFullName() end) or "?" end
    local Path = Try(function() return Data.LayoutPath end)
    local Seed = Try(function() return Data.LayoutSeed end)
    Out(Ar, "suspend save in memory: BiomeConfig=" .. tostring(ConfigName) .. ", LayoutPath=" .. Text(Path)
        .. ", LayoutSeed=" .. tostring(Seed))
end

local function ResumePoint(Ar, Statics, Controller)
    local Result, Problem = Try(function() return Statics:CanResumePointBeCreated(Controller) end)
    if Result == nil then
        Out(Ar, "resume point: the game's check could not be called (" .. tostring(Problem) .. ")")
        return
    end
    local Success, SuccessError = Try(function() return Result.bSuccess end)
    local Reasons, ReasonsError = Try(function() return Items(Result.FailureReasons) end)
    local Line = "resume point can be made now: " .. (SuccessError and ("unreadable: " .. SuccessError) or tostring(Success))
    if ReasonsError then
        Line = Line .. "; reasons unreadable: " .. ReasonsError
    elseif #Reasons > 0 then
        Line = Line .. "; the game's reasons: " .. table.concat(Reasons, ", ")
    end
    Out(Ar, Line)
end

local function CycleState(Ar, Controller)
    local GameState = First("BP_GameState_C", "TouristGameState")
    if GameState then
        local Resumed, Error = Try(function() return GameState:IsResumedCycle() end)
        Out(Ar, "this cycle was resumed: " .. (Error and ("unreadable: " .. Error) or tostring(Resumed)))
    else
        Out(Ar, "no game state yet")
    end

    local Class = StaticFindObject("/Script/Returnal.Default__SuspendAndResume")
    local Manager = Valid(Class) and Try(function() return Class:Get(Controller) end) or nil
    if Valid(Manager) then
        local Mode, Error = Try(function() return Manager:GetAutoSaveMode() end)
        Out(Ar, "auto-save mode: " .. (Error and ("unreadable: " .. Error) or tostring(Mode))
            .. " (bits: 1 room change, 2 background, 4 suspend)")
    else
        Out(Ar, "no suspend manager")
    end

    local Helpers = StaticFindObject("/Script/Returnal.Default__TouristHelperLibrary")
    local Biomes = Valid(Helpers) and Try(function() return Helpers:GetBiomeManager(Controller) end) or nil
    if Valid(Biomes) then
        local BootMode = Try(function() return Biomes:GetBootMode() end)
        local Biome = Try(function() return Biomes:GetCurrentBiome() end)
        local State = Try(function() return Biomes:GetCurrentBiomeState() end)
        Out(Ar, "boot mode " .. Label(BOOT_MODES, BootMode) .. ", biome " .. tostring(Biome) .. ", biome state " .. tostring(State)
            .. " (a resume point needs state 2, and boot mode 0 makes none while saving)")
    else
        Out(Ar, "no biome manager")
    end
end

local function Settings(Ar)
    local Kismet = StaticFindObject("/Script/Engine.Default__KismetSystemLibrary")
    if not Valid(Kismet) then return end
    local Parts = {}
    for _, Name in ipairs({ "SuspendAndResume.AutoResume", "SuspendAndResume.SaveParity" }) do
        local Value, Error = Try(function() return Kismet:GetConsoleVariableBoolValue(Name) end)
        Parts[#Parts + 1] = Name .. "=" .. (Error and "unreadable" or tostring(Value))
    end
    Out(Ar, table.concat(Parts, ", "))
end

local function BootScreen(Ar)
    local Screen = First("WBP_BootMenu_C")
    if not Screen then return end
    local Parts = {}
    for _, Name in ipairs({ "Button_QuickStart_Resume", "Overlay_DeveloperMenu" }) do
        local Widget = Try(function() return Screen[Name] end)
        if Valid(Widget) then
            local Shown, Error = Try(function() return Widget:GetVisibility() end)
            Parts[#Parts + 1] = Name .. " " .. (Error and ("unreadable: " .. Error) or Label(VISIBILITY, Shown))
        else
            Parts[#Parts + 1] = Name .. " not found"
        end
    end
    Out(Ar, "boot screen: " .. table.concat(Parts, ", "))
end

local function Info(Ar)
    local Controller = Try(function() return UEHelpers.GetPlayerController() end)
    if not Valid(Controller) then
        Out(Ar, "no player controller yet")
        return
    end
    local Statics = StaticFindObject("/Script/Returnal.Default__TouristGameplayStatics")
    if not Valid(Statics) then
        Out(Ar, "TouristGameplayStatics not found")
        return
    end
    for _, Step in ipairs({
        function() ValiditySave(Ar, Statics, Controller) end,
        function() SuspendSave(Ar, Statics, Controller) end,
        function() ResumePoint(Ar, Statics, Controller) end,
        function() CycleState(Ar, Controller) end,
        function() Settings(Ar) end,
        function() BootScreen(Ar) end,
    }) do
        local Ok, Problem = pcall(Step)
        if not Ok then Out(Ar, "a read failed: " .. tostring(Problem)) end
    end
end

RegisterConsoleCommandHandler("suspend_info", function(FullCommand, Parameters, Ar)
    Info(Ar)
    return true
end)

print(TAG .. " " .. VERSION .. " loaded: suspend_info\n")
