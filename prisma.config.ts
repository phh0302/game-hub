import { defineConfig } from "prisma/config";

// Prisma 7 không tự đọc .env nữa: máy dev đọc file .env (nếu có); CI / Vercel đã có biến môi trường sẵn
try {
  process.loadEnvFile();
} catch {
  // không có .env – dùng biến môi trường hiện có
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migration cần kết nối TRỰC TIẾP (không qua pooler). `prisma generate` không kết nối nên chưa đặt biến cũng không sao.
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "postgresql://localhost:5432/unset",
  },
});
