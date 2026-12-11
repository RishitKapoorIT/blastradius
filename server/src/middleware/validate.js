export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      const err = new Error('Validation failed');
      err.status = 400;
      err.details = details;
      return next(err);
    }
    req.body = result.data;
    return next();
  };
}
