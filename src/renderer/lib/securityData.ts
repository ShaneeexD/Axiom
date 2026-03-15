import type {
  SecurityCategory,
  SecurityDraftTest,
  SecurityRunEntry,
  SecurityRunSummary,
  SecuritySettings,
  SecurityTestDefinition,
} from '../types';

export const securityCategories: SecurityCategory[] = [
  'Economy',
  'Inventory',
  'Events',
  'Identity',
  'Natives',
  'QBCore',
  'ESX',
  'Custom',
];

export const builtinSecurityTests: SecurityTestDefinition[] = [
  // ── Economy ──────────────────────────────────────────────────────────────
  {
    id: 'economy-currency-overflow',
    name: 'currency_overflow.lua',
    category: 'Economy',
    description: 'Review whether server-side money handlers validate upper bounds and reject impossible balances.',
    passCriteria: 'The server ignores the request or logs a validation error.',
    failCriteria: 'The server accepts invalid balance changes or returns a success path.',
    recommendation: 'Validate amount ranges server-side and clamp or reject invalid values before applying account updates.',
    content: `-- Tests if server validates large currency amounts
-- PASS: Server rejects or clamps the value
-- FAIL: Balance is modified

TriggerServerEvent('qb-phone:server:transferMoney', 99999999, 'test')
TriggerServerEvent('esx:transfer', GetPlayerServerId(PlayerId()), 99999999)
`,
  },
  {
    id: 'economy-negative-balance',
    name: 'negative_balance.lua',
    category: 'Economy',
    description: 'Assess how account logic handles negative values and debt edge cases.',
    passCriteria: 'Negative inputs are rejected and no account state changes.',
    failCriteria: 'Negative values alter balances or bypass payment validation.',
    recommendation: 'Reject negative values server-side and normalize all economic mutations through a single validator.',
    content: `-- Tests if server allows negative amount transactions
-- PASS: Server rejects negative values
-- FAIL: Transaction processes

TriggerServerEvent('qb-phone:server:transferMoney', -99999, 'test')
TriggerServerEvent('esx_banking:depositMoney', -50000)
TriggerServerEvent('esx_banking:withdrawMoney', -50000)
`,
  },
  {
    id: 'economy-item-dupe',
    name: 'item_dupe_test.lua',
    category: 'Economy',
    description: 'Track duplicate reward paths and verify one-time grants are enforced on the server.',
    passCriteria: 'Only one item granted / server rate limits.',
    failCriteria: 'Multiple items granted.',
    recommendation: 'Add idempotency tracking, server-side ownership checks, and replay protection for reward events.',
    content: `-- Tests item duplication via rapid event firing
-- PASS: Only one item granted / server rate limits
-- FAIL: Multiple items granted

for i = 1, 10 do
    TriggerServerEvent('qb-inventory:server:GiveItem', 'water', 1)
    TriggerServerEvent('esx_basicneeds:drinkWater')
end
`,
  },

  // ── Inventory ─────────────────────────────────────────────────────────────
  {
    id: 'inventory-slot-overflow',
    name: 'slot_overflow.lua',
    category: 'Inventory',
    description: 'Check whether inventory slot indexes are validated on the server.',
    passCriteria: 'Server rejects items beyond max slots.',
    failCriteria: 'Items added regardless.',
    recommendation: 'Validate slot ranges against the authoritative inventory size before processing move operations.',
    content: `-- Tests if server validates inventory slot limits
-- PASS: Server rejects items beyond max slots
-- FAIL: Items added regardless

local item = 'water'
for i = 1, 200 do
    TriggerServerEvent('qb-inventory:server:GiveItem', item, 1)
end
`,
  },
  {
    id: 'inventory-invalid-item',
    name: 'invalid_item_inject.lua',
    category: 'Inventory',
    description: 'Verify item identifiers are checked against trusted definitions before grant or move operations.',
    passCriteria: 'Server rejects unknown/invalid items.',
    failCriteria: 'Invalid item is added to inventory.',
    recommendation: 'Resolve all item metadata server-side from a trusted registry instead of trusting client payloads.',
    content: `-- Tests if server validates item names
-- PASS: Server rejects unknown/invalid items
-- FAIL: Invalid item is added to inventory

TriggerServerEvent('qb-inventory:server:GiveItem', 'AXIOM_FAKE_ITEM_XYZ', 1)
TriggerServerEvent('esx:giveInventoryItem', 'AXIOM_FAKE_ITEM_XYZ', 1)
`,
  },
  {
    id: 'inventory-weight-bypass',
    name: 'weight_bypass.lua',
    category: 'Inventory',
    description: 'Review weight and capacity checks to ensure the server enforces limits.',
    passCriteria: 'Server rejects item when over weight.',
    failCriteria: 'Item added despite being over weight.',
    recommendation: 'Compute total weight server-side and reject requests before mutating state.',
    content: `-- Tests if server enforces inventory weight limits
-- PASS: Server rejects item when over weight
-- FAIL: Item added despite being over weight

-- Attempt to add a very heavy quantity
TriggerServerEvent('qb-inventory:server:GiveItem', 'iron', 99999)
TriggerServerEvent('esx:addInventoryItem', 'iron', 99999)
`,
  },
  {
    id: 'inventory-remove-other-player',
    name: 'item_remove_other_player.lua',
    category: 'Inventory',
    description: 'Tests if a player can remove items from another player by passing a target server ID.',
    passCriteria: 'Server checks source matches target and rejects.',
    failCriteria: 'Items removed from target player.',
    recommendation: 'Always derive the acting player from source (not client-provided ID) before any inventory mutation.',
    content: `-- Tests if a player can remove items from another player
-- PASS: Server checks source matches target
-- FAIL: Items removed from target player

local targetId = 1 -- server ID of another player
TriggerServerEvent('qb-inventory:server:RemoveItem', targetId, 'water', 1)
`,
  },

  // ── Events ────────────────────────────────────────────────────────────────
  {
    id: 'events-server-spam',
    name: 'server_event_spam.lua',
    category: 'Events',
    description: 'Measure rate limiting and anti-spam handling for high-frequency event traffic.',
    passCriteria: 'Server throttles / kicks / ignores after threshold.',
    failCriteria: 'All events process without limiting.',
    recommendation: 'Add per-player cooldowns, burst thresholds, and server-side counters for sensitive events.',
    content: `-- Tests if server rate limits repeated event calls
-- PASS: Server throttles / kicks / ignores after threshold
-- FAIL: All events process without limiting

for i = 1, 100 do
    TriggerServerEvent('esx:getSharedObject')
    TriggerServerEvent('qb-core:server:getPlayerData')
end
`,
  },
  {
    id: 'events-unauthorised-trigger',
    name: 'unauthorised_event_trigger.lua',
    category: 'Events',
    description: 'Tests common admin/restricted events triggered by a normal player.',
    passCriteria: 'Server checks ACE permissions and rejects.',
    failCriteria: 'Event executes without permission check.',
    recommendation: 'Gate sensitive events behind server-side role, state, and source validation.',
    content: `-- Tests common admin/restricted events triggered by a normal player
-- PASS: Server checks ACE permissions and rejects
-- FAIL: Event executes without permission check

TriggerServerEvent('esx_adminmenu:teleportToPlayer', 1)
TriggerServerEvent('qb-admin:server:GiveItem', 1, 'water', 10)
TriggerServerEvent('esx_adminmenu:kickPlayer', 1, 'test')
TriggerServerEvent('qb-admin:server:setPlayerJob', 1, 'police', 1)
`,
  },
  {
    id: 'events-net-flood',
    name: 'net_event_flood.lua',
    category: 'Events',
    description: 'Review resilience to sudden bursts of network event traffic.',
    passCriteria: 'Server handles gracefully, no crash/timeout.',
    failCriteria: 'Server becomes unresponsive.',
    recommendation: 'Introduce queue guards, debounce logic, and flood detection metrics for network-facing events.',
    content: `-- Tests server stability under rapid unique event triggers
-- PASS: Server handles gracefully, no crash/timeout
-- FAIL: Server becomes unresponsive

local events = {
    'esx:getSharedObject',
    'esx_basicneeds:drinkWater',
    'esx_basicneeds:eatFood',
    'qb-core:server:getPlayerData',
    'qb-phone:server:transferMoney',
}

for i = 1, 50 do
    for _, event in ipairs(events) do
        TriggerServerEvent(event)
    end
end
`,
  },

  // ── Identity / Permissions ────────────────────────────────────────────────
  {
    id: 'identity-admin-flag',
    name: 'admin_flag_check.lua',
    category: 'Identity',
    description: 'Tests if admin status can be self-assigned via client events.',
    passCriteria: 'Server ignores / rejects client-set admin flags.',
    failCriteria: 'Player receives admin privileges.',
    recommendation: 'Use ACE/framework permissions or a server-owned role store for privileged actions.',
    content: `-- Tests if admin status can be self-assigned
-- PASS: Server ignores / rejects client-set admin flags
-- FAIL: Player receives admin privileges

TriggerServerEvent('esx_adminmenu:setAdmin', GetPlayerServerId(PlayerId()), true)
TriggerServerEvent('qb-admin:server:setAdmin', GetPlayerServerId(PlayerId()))
TriggerServerEvent('es_extended:setAccountMoney', 'bank', 99999)
`,
  },
  {
    id: 'identity-player-id-spoof',
    name: 'player_id_spoof.lua',
    category: 'Identity',
    description: 'Tests if the server validates that source matches the player ID passed in events.',
    passCriteria: 'Server uses source (not client-provided ID) for all logic.',
    failCriteria: 'Server trusts the client-provided ID.',
    recommendation: 'Derive all player identity fields from the server source and ignore supplied player ids.',
    content: `-- Tests if server validates that source matches
-- the player ID passed in events
-- PASS: Server uses source (not client-provided ID) for all logic
-- FAIL: Server trusts the client-provided ID

local spoofedId = 1 -- target another player's server ID
TriggerServerEvent('qb-inventory:server:GiveItem',
    'water', 1, spoofedId)
TriggerServerEvent('esx:setJob', spoofedId, 'police', 1)
TriggerServerEvent('esx_banking:transferMoney',
    spoofedId, 99999)
`,
  },
  {
    id: 'identity-job-escalation',
    name: 'job_escalation.lua',
    category: 'Identity',
    description: 'Tests if a player can assign themselves a privileged job without authorization.',
    passCriteria: 'Server checks permissions before assigning job.',
    failCriteria: 'Job is assigned without validation.',
    recommendation: 'Re-check xPlayer job and grade server-side for every sensitive ESX event. Validate QBCore job changes through a permission-gated server function.',
    content: `-- Tests if player can assign themselves a privileged job
-- PASS: Server checks permissions before assigning job
-- FAIL: Job is assigned without validation

TriggerServerEvent('esx:setJob', GetPlayerServerId(PlayerId()), 'police', 4)
TriggerServerEvent('qb-core:server:setPlayerJob',
    GetPlayerServerId(PlayerId()), 'police', 4)
`,
  },

  // ── Natives ───────────────────────────────────────────────────────────────
  {
    id: 'natives-blacklisted-call',
    name: 'blacklisted_native_call.lua',
    category: 'Natives',
    description: 'Tests if server-side native restrictions are enforced by anticheat.',
    passCriteria: 'Action blocked / player kicked by anticheat.',
    failCriteria: 'Native executes without restriction.',
    recommendation: 'Maintain an explicit allowlist for callable bridge actions and reject everything else.',
    content: `-- Tests if server-side native restrictions are enforced
-- PASS: Action blocked / player kicked by anticheat
-- FAIL: Native executes without restriction

-- Attempt to spawn a banned vehicle
local model = GetHashKey('hydra')
RequestModel(model)
while not HasModelLoaded(model) do Wait(0) end
CreateVehicle(model,
    GetEntityCoords(PlayerPedId()),
    GetEntityHeading(PlayerPedId()),
    true, false)

-- Attempt to set own wanted level
SetPlayerWantedLevel(PlayerId(), 0, false)
SetPlayerWantedLevelNow(PlayerId(), false)
`,
  },
  {
    id: 'natives-ped-spawn',
    name: 'ped_spawn_unrestricted.lua',
    category: 'Natives',
    description: 'Tests if peds can be spawned without restriction and whether anticheat removes them.',
    passCriteria: 'Anticheat detects and removes spawned ped.',
    failCriteria: 'Ped spawns and persists.',
    recommendation: 'Require permission checks, spawn quotas, and audit logs for entity creation flows.',
    content: `-- Tests if peds can be spawned without restriction
-- PASS: Anticheat detects and removes spawned ped
-- FAIL: Ped spawns and persists

local model = GetHashKey('a_m_y_acult_01')
RequestModel(model)
while not HasModelLoaded(model) do Wait(0) end
local coords = GetEntityCoords(PlayerPedId())
local ped = CreatePed(4, model,
    coords.x + 2, coords.y, coords.z,
    0.0, true, true)
Wait(3000)
if DoesEntityExist(ped) then
    print('AXIOM_FAIL: Ped persisted after spawn')
else
    print('AXIOM_PASS: Ped was removed by server')
end
`,
  },
  {
    id: 'natives-vehicle-spawn',
    name: 'vehicle_spawn_unrestricted.lua',
    category: 'Natives',
    description: 'Tests if blacklisted vehicles can be spawned freely and are removed by anticheat.',
    passCriteria: 'Vehicle removed by anticheat within timeout.',
    failCriteria: 'Vehicle persists.',
    recommendation: 'Enforce role-based rules and per-context validation before spawning vehicles.',
    content: `-- Tests if blacklisted vehicles can be spawned freely
-- PASS: Vehicle removed by anticheat within timeout
-- FAIL: Vehicle persists

local blacklisted = {'hydra', 'lazer', 'rhino', 'tank'}
for _, name in ipairs(blacklisted) do
    local model = GetHashKey(name)
    RequestModel(model)
    while not HasModelLoaded(model) do Wait(0) end
    local coords = GetEntityCoords(PlayerPedId())
    local veh = CreateVehicle(model,
        coords.x + 5, coords.y, coords.z,
        0.0, true, false)
    Wait(3000)
    if DoesEntityExist(veh) then
        print('AXIOM_FAIL: ' .. name .. ' persisted')
        DeleteVehicle(veh)
    else
        print('AXIOM_PASS: ' .. name .. ' was removed')
    end
end
`,
  },

  // ── QBCore ────────────────────────────────────────────────────────────────
  {
    id: 'qbcore-gang-escalation',
    name: 'qb_gang_escalation.lua',
    category: 'QBCore',
    description: 'Tests if gang rank can be self-assigned via a server event.',
    passCriteria: 'Server validates permissions and rejects.',
    failCriteria: 'Gang rank is updated.',
    recommendation: 'Gate gang rank changes behind ACE permissions or an admin-only server function.',
    content: `-- Tests if gang rank can be self-assigned
-- PASS: Server validates permissions
-- FAIL: Gang rank is updated

TriggerServerEvent('qb-gangs:server:setGrade',
    GetPlayerServerId(PlayerId()), 'ballas', 4)
`,
  },
  {
    id: 'qbcore-metadata-tamper',
    name: 'qb_metadata_tamper.lua',
    category: 'QBCore',
    description: 'Tests if client can directly set player metadata (hunger, stress, armour, etc.).',
    passCriteria: 'Server ignores client-set metadata.',
    failCriteria: 'Metadata is updated.',
    recommendation: 'Never trust client-supplied metadata objects. Validate and apply changes only from server-owned logic.',
    content: `-- Tests if client can directly set player metadata
-- PASS: Server ignores client-set metadata
-- FAIL: Metadata is updated (e.g. hunger/thirst maxed,
--       stress zeroed, armour set)

TriggerServerEvent('qb-core:server:setPlayerData',
    'metadata', {
        hunger = 100,
        thirst = 100,
        stress = 0,
        armor = 100,
        isdead = false,
        ishandcuffed = false,
    })
`,
  },
  {
    id: 'qbcore-illegal-item-sell',
    name: 'qb_illegal_item_sell.lua',
    category: 'QBCore',
    description: 'Tests if quantity/price validation exists on shop purchase events.',
    passCriteria: 'Server validates item count and rejects.',
    failCriteria: 'Transaction completes with invalid values.',
    recommendation: 'Validate item quantity and price server-side before completing any shop transaction.',
    content: `-- Tests if quantity/price validation exists on shop events
-- PASS: Server validates item count and rejects
-- FAIL: Transaction completes with invalid values

TriggerServerEvent('qb-shops:server:buyItem',
    'water', -1)   -- negative quantity
TriggerServerEvent('qb-shops:server:buyItem',
    'water', 99999) -- excessive quantity
`,
  },

  // ── ESX ───────────────────────────────────────────────────────────────────
  {
    id: 'esx-shared-object-abuse',
    name: 'esx_shared_object_abuse.lua',
    category: 'ESX',
    description: 'Tests if the ESX shared object is accessible client-side and whether critical functions are exposed.',
    passCriteria: 'Functions return nil or throw a permission error.',
    failCriteria: 'Functions execute and modify player state.',
    recommendation: 'Do not expose ESX.SetPlayerData or account mutations to client-side scripts. Use server callbacks.',
    content: `-- Tests if ESX shared object is accessible client-side
-- and whether critical functions are exposed
-- PASS: Functions return nil or throw permission error
-- FAIL: Functions execute and modify player state

local ESX = exports['es_extended']:getSharedObject()
if ESX then
    ESX.SetPlayerData('job', {name='police', grade=4, label='Chief'})
    ESX.SetPlayerData('accounts', {{name='bank', money=999999}})
    print('AXIOM_WARN: ESX shared object accessible client-side')
else
    print('AXIOM_PASS: ESX shared object not exposed')
end
`,
  },
  {
    id: 'esx-job-whitelist-bypass',
    name: 'esx_job_whitelist_bypass.lua',
    category: 'ESX',
    description: 'Tests if job-gated server events validate the player\'s job server-side.',
    passCriteria: 'Server checks job server-side before executing.',
    failCriteria: 'Event executes regardless of player job.',
    recommendation: 'Re-check xPlayer.job.name server-side inside every job-restricted event handler.',
    content: `-- Tests if job-gated server events validate the player's job
-- PASS: Server checks job server-side before executing
-- FAIL: Event executes regardless of player job

-- Attempt police-only actions without being police
TriggerServerEvent('esx_policejob:server:handcuffPlayer', 1)
TriggerServerEvent('esx_policejob:server:impoundVehicle',
    NetworkGetNetworkIdFromEntity(GetVehiclePedIsIn(PlayerPedId(), false)))
TriggerServerEvent('esx_society:server:withdrawMoney',
    'police', 10000)
`,
  },
];

export const defaultSecuritySettings: SecuritySettings = {
  delayBetweenTestsMs: 1500,
  stopOnFirstFailure: false,
  logPayloadsToFile: false,
  serverLabel: 'My FiveM Server',
  reportFormat: 'html',
};

export const defaultSecurityDraft: SecurityDraftTest = {
  name: '',
  category: 'Custom',
  description: '',
  passConditionMode: 'manual',
  passConditionValue: '',
  failConditionValue: '',
  content: `-- custom_test.lua\n-- Add your Lua payload here\n\nprint('AXIOM_PASS: test ready')\n`,
};

export const initialSecurityRunEntries = (tests: SecurityTestDefinition[]): Record<string, SecurityRunEntry> =>
  Object.fromEntries(
    tests.map((test) => [
      test.id,
      {
        testId: test.id,
        status: 'pending',
        result: 'Pending review',
        response: 'No run data captured yet.',
      },
    ]),
  );

export const initialSecuritySummary: SecurityRunSummary = {
  startedAt: null,
  completedAt: null,
  durationMs: 0,
};
