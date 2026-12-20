import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

type NestMethodDecorator = (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => void;

/**
 * Marks a route as not requiring a valid session (e.g. login itself).
 * Uses the metadata key @nestjs/authorization reads (`Symbol.for`'d, so
 * shared across package copies), so the route is exempt from that guard's
 * deny-by-default too — a @Public() route needs no @Can.Anyone().
 */
export const Public = () => {
  const authPublic = SetMetadata(Symbol.for('@nestjs/authentication:public'), true) as NestMethodDecorator;
  return (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    // SessionGuard reads this string key; authorization reads the symbol one.
    Reflect.defineMetadata(IS_PUBLIC_KEY, true, descriptor ? descriptor.value : target);
    authPublic(target, key, descriptor);
  };
};

/** Marks a route any signed-in user may call (the key @Can.Anyone writes). */
export const Anyone = () => SetMetadata('authorization:can-anyone', true);
