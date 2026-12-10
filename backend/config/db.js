const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    const indexes = await Appointment.collection.indexes().catch(() => []);
    const legacySlotIndex = indexes.find((index) =>
      index.unique &&
      index.key?.doctor === 1 &&
      index.key?.date === 1 &&
      index.key?.time === 1 &&
      index.key?.status === 1 &&
      !index.partialFilterExpression
    );

    if (legacySlotIndex) {
      await Appointment.collection.dropIndex(legacySlotIndex.name);
      console.log("Removed legacy appointment slot index");
    }

    await Appointment.collection.createIndex(
      { doctor: 1, date: 1, time: 1, status: 1 },
      {
        unique: true,
        name: "confirmed_appointment_slot_unique",
        partialFilterExpression: {
          time: { $type: "string" },
          status: "booked",
          approvalStatus: "approved",
        },
      }
    );
    console.log(`✅ DB Connected: ${conn.connection.host}`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

module.exports = connectDB;
