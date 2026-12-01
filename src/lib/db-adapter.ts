import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma 7 cần driver adapter. Giữ hành vi gần Prisma 6: chờ kết nối tối đa 5 giây (pg mặc định chờ mãi),
 * pool nhỏ vì mỗi hàm serverless của Vercel giữ pool riêng (Neon pooler gánh phần còn lại).
 * DATABASE_POOL_MAX đổi được khi tự host (Docker) cần nhiều kết nối hơn.
 */
export function createDbAdapter(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error("Thiếu DATABASE_URL");
  return new PrismaPg({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX) || 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  });
}
