const log = (level, action, fields = {}) => {
  console.log(
    JSON.stringify({
      level,
      action,
      timestamp: new Date().toISOString(),
      ...fields,
    }),
  );
};

export const logInfo = (action, fields) => log('info', action, fields);
export const logWarn = (action, fields) => log('warn', action, fields);
export const logError = (action, fields) => log('error', action, fields);

export const logResolverStart = (resolver, fields = {}) => {
  logInfo(`${resolver}.start`, fields);
};

export const logResolverSuccess = (resolver, fields = {}) => {
  logInfo(`${resolver}.success`, fields);
};

export const logResolverError = (resolver, error, fields = {}) => {
  logError(`${resolver}.error`, {
    ...fields,
    errorMessage: error?.message ?? String(error),
  });
};
