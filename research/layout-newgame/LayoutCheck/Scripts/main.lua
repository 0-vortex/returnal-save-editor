-- LayoutCheck: one UE4SS console command, biome_cache, for the layout-newgame test (21 Dec 2026).
--
-- Prints ULevelGenCache::GetLastLoadStatus(), the layout the cache loaded last (generator/flags/
-- variant/seed), to the console and to UE4SS.log. The handler is BiomeSwitchMod's biome_cache, which
-- worked in the CS and CF tests, without that mod's other commands and death hook: BiomeSwitchMod
-- stays off while TheiaFight is on. This registers no hooks and no keys, and writes no files.

local TAG = "[LayoutCheck]"

local function Out(Ar, Message)
    print(TAG .. " " .. Message .. "\n")
    if type(Ar) == "userdata" and Ar:type() == "FOutputDevice" then
        Ar:Log(TAG .. " " .. Message)
    end
end

local function Valid(Object)
    return Object ~= nil and type(Object) == "userdata" and Object:IsValid()
end

RegisterConsoleCommandHandler("biome_cache", function(FullCommand, Parameters, Ar)
    local Cache = StaticFindObject("/Script/Returnal.Default__LevelGenCache")
    if not Valid(Cache) then
        Out(Ar, "LevelGenCache default object not found")
        return true
    end
    local Status = Cache:GetLastLoadStatus()
    if type(Status) ~= "string" and Status ~= nil and Status.ToString then
        Status = Status:ToString()
    end
    Out(Ar, "last layout load: " .. tostring(Status))
    return true
end)

print(TAG .. " loaded: biome_cache\n")
