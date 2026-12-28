const crypto = require("crypto");
const Notification = require("../models/Notification");

const publishNotification = async (io, data, dedupeKey) => {
  if (!data.user) return null;
  let notification;
  if (dedupeKey) {
    const id = crypto.createHash("sha256").update(dedupeKey).digest("hex").slice(0, 24);
    const result = await Notification.findOneAndUpdate(
      { _id: id }, { $setOnInsert: data },
      { upsert: true, new: true, includeResultMetadata: true, runValidators: true }
    );
    if (!result.lastErrorObject?.upserted) return null;
    notification = result.value;
  } else {
    notification = await Notification.create(data);
  }
  io?.to(`user:${data.user}`).emit("notification", notification);
  return notification;
};

module.exports = publishNotification;
