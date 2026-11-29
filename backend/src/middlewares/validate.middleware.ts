import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject, ZodEffects } from 'zod';

type ZodSchemaLike = AnyZodObject | ZodEffects<AnyZodObject>;

export function validateBody(schema: ZodSchemaLike) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function validateQuery(schema: ZodSchemaLike) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      req.query = parsed as Request['query'];
      next();
    } catch (err) {
      next(err);
    }
  };
}
