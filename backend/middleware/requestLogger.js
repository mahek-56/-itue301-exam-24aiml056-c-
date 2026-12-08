const requestLogger = (req, res, next) => {
  const startTime = process.hrtime.bigint();

  res.on("finish", () => {
    const elapsedNs = process.hrtime.bigint() - startTime;
    const elapsedMs = Math.max(0, Math.round(Number(elapsedNs) / 1_000_000));
    console.log(
      `[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${elapsedMs} ms]`
    );
  });

  next();
};

module.exports = requestLogger;
