-- Điều khoản Platform API: studio đồng ý (có phiên bản) trước khi tạo key mới
ALTER TABLE "Studio" ADD COLUMN "platformTermsVersion" TEXT,
ADD COLUMN "platformTermsAcceptedAt" TIMESTAMP(3),
ADD COLUMN "platformTermsAcceptedById" TEXT;
