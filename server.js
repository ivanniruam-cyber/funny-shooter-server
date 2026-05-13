import { WebSocketServer } from "ws"

const wss = new WebSocketServer({ port: 8080 })
const rooms = new Map()

console.log("✅ Server started on ws://localhost:8080")
console.log("Waiting for players...")

wss.on("connection", (ws) => {
  let roomId = null
  let playerId = null

  // Найти комнату где ждёт 1 игрок, или создать новую
  for (const [id, room] of rooms) {
    if (room.players.size === 1) {
      roomId = id
      break
    }
  }

  if (!roomId) {
    roomId = Math.random().toString(36).slice(2)
    rooms.set(roomId, { players: new Map() })
    console.log(`Room created: ${roomId}`)
  }

  const room = rooms.get(roomId)
  playerId = room.players.size === 0 ? "p1" : "p2"
  room.players.set(playerId, ws)

  console.log(`Player ${playerId} joined room ${roomId}`)

  // Сказать клиенту кто он
  ws.send(JSON.stringify({ type: "init", playerId }))

  // Если оба игрока в комнате — начать игру
  if (room.players.size === 2) {
    console.log(`Room ${roomId} — GAME START!`)
    for (const [, client] of room.players) {
      client.send(JSON.stringify({ type: "start" }))
    }
  } else {
    ws.send(JSON.stringify({ type: "waiting" }))
  }

  ws.on("message", (raw) => {
    let data
    try { data = JSON.parse(raw) } catch { return }

    // Переслать сообщение второму игроку в комнате
    for (const [id, client] of room.players) {
      if (id !== playerId && client.readyState === 1) {
        client.send(JSON.stringify({ ...data, from: playerId }))
      }
    }
  })

  ws.on("close", () => {
    room.players.delete(playerId)
    console.log(`Player ${playerId} left room ${roomId}`)

    for (const [, client] of room.players) {
      client.send(JSON.stringify({ type: "opponent_left" }))
    }

    if (room.players.size === 0) {
      rooms.delete(roomId)
      console.log(`Room ${roomId} deleted`)
    }
  })
})