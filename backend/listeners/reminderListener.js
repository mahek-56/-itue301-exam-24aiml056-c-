const appointmentEvents = require("../events/appointmentEvents");

let listenerRegistered = false;

function registerReminderListener() {
  if (listenerRegistered) {
    return;
  }
  listenerRegistered = true;

  appointmentEvents.on("appointment-booked", async (payload) => {
    try {
      const startTimestamp = new Date().toISOString();
      console.log(
        `[REMINDER] start ${startTimestamp} (simulated SMS for ${payload.appointmentNo})`
      );

      await new Promise((resolve) => setTimeout(resolve, 2000));

      const doneTimestamp = new Date().toISOString();
      console.log(
        `[REMINDER] done ${doneTimestamp} (simulated SMS sent for ${payload.appointmentNo} - ${payload.doctorName} at ${payload.timeSlot})`
      );
    } catch (error) {
      console.error("[REMINDER] error processing simulated SMS:", error.message);
    }
  });
}

registerReminderListener();

module.exports = registerReminderListener;
