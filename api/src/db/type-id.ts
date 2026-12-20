import { customType } from 'drizzle-orm/pg-core';
import { TypeId, typeidUnboxed, toUUID, fromUUID } from 'typeid-js';

export const typeId = <T extends string>(prefix: T, columnName?: string) => {
  const builder = customType<{
    data: TypeId<T>;
    driverData: string;
  }>({
    dataType() {
      return 'uuid';
    },
    fromDriver(value: string): TypeId<T> {
      return fromUUID(value, prefix);
    },
    toDriver(value: TypeId<T>): string {
      return toUUID(value as TypeId<T>);
    },
  });

  return columnName ? builder(columnName) : builder();
};

// Optional helper for primary keys with automatic generation
export const primaryTypeId = <T extends string>(prefix: T, columnName = 'id') =>
  typeId(prefix, columnName)
    .primaryKey()
    .$defaultFn(() => typeidUnboxed(prefix));
