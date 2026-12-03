export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export function parseLogLevel(raw: string | undefined): LogLevel {
  const value = raw?.trim().toLowerCase();
  return value && value in LEVELS ? (value as LogLevel) : "info";
}

export type LogSink = {
  log: (line: string) => void;
  warn: (line: string) => void;
  error: (line: string) => void;
};

export type Logger = Record<LogLevel, (message: string) => void>;

export function createLogger(
  sink: LogSink = console,
  scope = "votoscope-web",
): Logger {
  const write = (level: LogLevel, message: string) => {
    if (LEVELS[level] < LEVELS[parseLogLevel(process.env.LOG_LEVEL)]) return;
    const line = `${new Date().toISOString()} ${level.padEnd(5)} [${scope}] ${message}`;
    sink[level === "debug" || level === "info" ? "log" : level](line);
  };

  return {
    debug: (message) => write("debug", message),
    info: (message) => write("info", message),
    warn: (message) => write("warn", message),
    error: (message) => write("error", message),
  };
}

export const logger = createLogger();
