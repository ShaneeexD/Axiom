local bridgeReady = false
local queuedMessages = {}

local function postToUi(payload)
  if bridgeReady then
    SendNUIMessage(payload)
    return
  end

  queuedMessages[#queuedMessages + 1] = payload
end

local function flushQueuedMessages()
  if not bridgeReady then
    return
  end

  for index = 1, #queuedMessages do
    SendNUIMessage(queuedMessages[index])
  end

  queuedMessages = {}
end

local function emitToDesktop(messageType, message)
  postToUi({
    action = 'emit',
    payload = {
      type = messageType,
      message = message,
    }
  })
end

local function registerPrintCapture(environment)
  environment.print = function(...)
    local parts = {}
    local values = { ... }

    for index = 1, #values do
      parts[index] = tostring(values[index])
    end

    emitToDesktop('print', table.concat(parts, '    '))
  end
end

local function executeScript(script)
  local environment = setmetatable({}, { __index = _G })
  registerPrintCapture(environment)

  local chunk, loadError = load(script, '@axiom_runtime', 't', environment)

  if not chunk then
    emitToDesktop('error', loadError)
    return false, loadError
  end

  local success, runtimeError = pcall(chunk)

  if not success then
    emitToDesktop('error', runtimeError)
    return false, runtimeError
  end

  emitToDesktop('success', 'Script executed inside FiveM client runtime.')
  return true, nil
end

RegisterNUICallback('bridgeReady', function(_, cb)
  bridgeReady = true
  flushQueuedMessages()
  emitToDesktop('system', 'Axiom bridge resource is ready.')
  cb({ ok = true })
end)

RegisterNUICallback('executeScript', function(data, cb)
  local script = type(data.script) == 'string' and data.script or ''
  local ok, errorMessage = executeScript(script)
  cb({ ok = ok, error = errorMessage })
end)

RegisterNUICallback('bridgeLog', function(data, cb)
  local messageType = type(data.type) == 'string' and data.type or 'info'
  local message = type(data.message) == 'string' and data.message or ''
  emitToDesktop(messageType, message)
  cb({ ok = true })
end)

CreateThread(function()
  SetNuiFocus(false, false)
  while true do
    Wait(30000)
    if bridgeReady then
      postToUi({ action = 'ping' })
    end
  end
end)
