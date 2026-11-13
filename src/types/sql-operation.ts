export const SQL_OPERATIONS = ['INSERT', 'UPDATE', 'DELETE', 'CREATE TABLE'] as const;
export type SqlOperation = (typeof SQL_OPERATIONS)[number];