-- BootMenu 0.2.0 (23 Dec 2026): shows Returnal's own developer boot menu.
--   0.2.0: bootmenu_info also prints the world's net driver (read-only; decides what a failed map load does, RE-088).
--   0.1.0 (22 Dec 2026): bootmenu, bootmenu_info.
--
-- The menu ships inside the boot screen (UI/BootMenu/WBP_BootMenu, the overlay "Overlay_DeveloperMenu"),
-- but the game only shows it when IsDeveloperMode() is true, and in the retail build that function
-- always returns false (research/reverse-engineering/README.md, RE-015). This mod calls the screen's own
-- event DevShowMenu, the one the game would call. It changes nothing else: no hooks, no files, no flags.
--
--   bootmenu        show the developer boot menu (console command, or F11)
--   bootmenu_info   print what the boot screen is doing; changes nothing
--
-- The boot screen starts the game by itself as soon as it appears, and its buttons do nothing once a
-- start is under way. To keep it idle, launch with an option the boot menu accepts but has no biome
-- for:  -BootBiome=CrimsonCity  (RE-014: nothing loads). Then run bootmenu.
--
-- The menu's buttons are the game's own and write story flags like the -BootBiome launch options do
-- (RE-012). Use a throwaway profile.

local TAG = "[BootMenu]"

local BOOT_MENU_STATES = { [0] = "None", [1] = "Inactive", [2] = "Pending", [3] = "Active" }

local function Out(Ar, Message)
    print(TAG .. " " .. Message .. "\n")
    if type(Ar) == "userdata" and Ar:type() == "FOutputDevice" then
        Ar:Log(TAG .. " " .. Message)
    end
end

local function Valid(Object)
    return Object ~= nil and type(Object) == "userdata" and Object:IsValid()
end

-- The live boot screen, or nil when it is not on screen (the game has started, or not booted yet).
local function BootScreen()
    local Screen = FindFirstOf("WBP_BootMenu_C")
    if Valid(Screen) then return Screen end
    return nil
end

-- A Blueprint variable of the screen, or nil if it cannot be read.
local function Read(Screen, Name)
    local Ok, Value = pcall(function() return Screen[Name] end)
    if Ok then return Value end
    return nil
end

local function Info(Ar)
    local Screen = BootScreen()
    if not Screen then
        Out(Ar, "no boot screen: the game has already started, or has not reached the boot screen yet")
        return nil
    end
    Out(Ar, "boot screen: " .. Screen:GetFullName())
    Out(Ar, "Launching = " .. tostring(Read(Screen, "Launching")) .. ", CompletionMenu = " .. tostring(Read(Screen, "CompletionMenu")))
    local Instance = FindFirstOf("BP_GameInstance_C")
    if not Valid(Instance) then Instance = FindFirstOf("TouristGameInstance") end
    if Valid(Instance) then
        local Ok, State = pcall(function() return Instance:GetBootMenuState() end)
        if Ok then Out(Ar, "boot menu state = " .. tostring(State) .. " (" .. (BOOT_MENU_STATES[State] or "?") .. ")") end
    end
    -- Read-only: the world's net driver, or none. A map button whose map does not ship ends in the
    -- game's disconnect handling, and that handling needs a net driver (RE-088).
    local Ok, Driver = pcall(function() return Screen:GetWorld().NetDriver end)
    if not Ok then
        Ok, Driver = pcall(function() return FindFirstOf("GameEngine").GameViewport.World.NetDriver end)
    end
    if Ok then
        Out(Ar, "world net driver = " .. (Valid(Driver) and Driver:GetFullName() or "none"))
    else
        Out(Ar, "world net driver: unreadable (" .. tostring(Driver) .. ")")
    end
    return Screen
end

local function Show(Ar)
    local Screen = Info(Ar)
    if not Screen then return end
    if Read(Screen, "Launching") == true then
        Out(Ar, "a start is already under way, so the menu's buttons will do nothing; launch with -BootBiome=CrimsonCity to keep the boot screen idle")
    end
    local Ok, Error = pcall(function() Screen:DevShowMenu() end)
    if Ok then
        Out(Ar, "DevShowMenu called")
    else
        Out(Ar, "DevShowMenu failed: " .. tostring(Error))
    end
end

RegisterConsoleCommandHandler("bootmenu", function(FullCommand, Parameters, Ar)
    Show(Ar)
    return true
end)

RegisterConsoleCommandHandler("bootmenu_info", function(FullCommand, Parameters, Ar)
    Info(Ar)
    return true
end)

-- Key callbacks run off the game thread; the call itself must happen on it.
RegisterKeyBind(Key.F11, function()
    ExecuteInGameThread(function()
        Show(nil)
    end)
end)

print(TAG .. " loaded: bootmenu (F11), bootmenu_info\n")
