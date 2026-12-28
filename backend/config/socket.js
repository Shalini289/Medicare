let io;
const jwt = require("jsonwebtoken");

const initSocket = (server) => {
  const { Server } = require("socket.io");

  io = new Server(server, {
    cors: { origin: "*" }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      if (!user.id) return next(new Error("Invalid session"));
      socket.data.userId = String(user.id);
      return next();
    } catch {
      return next(new Error("Invalid session"));
    }
  });

  const leaveVideoRoom = (socket) => {
    const roomId = socket.data.videoRoomId;

    if (!roomId) return;

    socket.leave(roomId);
    socket.to(roomId).emit("videoUserLeft", { socketId: socket.id });
    socket.data.videoRoomId = null;
  };

  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);
    if (socket.data.userId) socket.join(`user:${socket.data.userId}`);

    socket.on("joinVideoRoom", ({ roomId, user } = {}) => {
      if (typeof roomId !== "string" || !roomId) return;

      leaveVideoRoom(socket);

      const videoRoom = `video:${roomId}`;
      socket.join(videoRoom);
      socket.data.videoRoomId = videoRoom;
      socket.data.videoUser = user || {};

      const peers = Array.from(io.sockets.adapter.rooms.get(videoRoom) || [])
        .filter((id) => id !== socket.id);

      socket.emit("videoRoomUsers", { users: peers });
      socket.to(videoRoom).emit("videoUserJoined", {
        socketId: socket.id,
        user: socket.data.videoUser
      });
    });

    socket.on("videoOffer", ({ target, description } = {}) => {
      if (!target || !description) return;
      socket.to(target).emit("videoOffer", {
        from: socket.id,
        description
      });
    });

    socket.on("videoAnswer", ({ target, description } = {}) => {
      if (!target || !description) return;
      socket.to(target).emit("videoAnswer", {
        from: socket.id,
        description
      });
    });

    socket.on("iceCandidate", ({ target, candidate } = {}) => {
      if (!target || !candidate) return;
      socket.to(target).emit("iceCandidate", {
        from: socket.id,
        candidate
      });
    });

    socket.on("leaveVideoRoom", () => {
      leaveVideoRoom(socket);
    });

    socket.on("disconnect", () => {
      leaveVideoRoom(socket);
    });
  });
};

const getIO = () => io;

module.exports = { initSocket, getIO };
