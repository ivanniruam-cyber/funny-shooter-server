const { WebSocketServer } = require("ws")

const PORT = process.env.PORT || 8080
const wss = new WebSocketServer({ port: PORT })

let players = {} // { ws, id }
let waitingPlayer = null

console.log(`🎮 Funny Shooter Server running on port ${PORT}`)

wss.on("connection", (ws) => {
  // Максимум 2 игрока
  if (Object.keys(players).length >= 2) {
    ws.send(JSON.stringify({ type: "error", message: "Server full" }))
    ws.close()
    return
  }

  // Назначаем ID
  const playerId = waitingPlayer === null ? "p1" : "p2"
  players[playerId] = ws
  ws.playerId = playerId

  ws.send(JSON.stringify({ type: "init", playerId }))
  console.log(`✅ ${playerId} connected`)

  if (waitingPlayer === null) {
    // Первый игрок — ждём второго
    waitingPlayer = ws
  } else {
    // Второй игрок — начинаем игру!
    waitingPlayer.send(JSON.stringify({ type: "start" }))
    ws.send(JSON.stringify({ type: "start" }))
    waitingPlayer = null
    console.log("🚀 Game started!")
  }

  ws.on("message", (raw) => {
    let data
    try { data = JSON.parse(raw) } catch { return }

    const opponentId = ws.playerId === "p1" ? "p2" : "p1"
    const opponent = players[opponentId]

    if (!opponent || opponent.readyState !== 1) return

    // Просто пересылаем противнику
    if (data.type === "move" || data.type === "hit") {
      opponent.send(JSON.stringify(data))
    }
  })

  ws.on("close", () => {
    console.log(`❌ ${ws.playerId} disconnected`)
    delete players[ws.playerId]

    if (waitingPlayer === ws) {
      waitingPlayer = null
    }

    // Сообщаем противнику
    const opponentId = ws.playerId === "p1" ? "p2" : "p1"
    const opponent = players[opponentId]
    if (opponent && opponent.readyState === 1) {
      opponent.send(JSON.stringify({ type: "opponent_left" }))
    }
  })

  ws.on("error", (err) => {
    console.error(`Error from ${ws.playerId}:`, err.message)
  })
})
