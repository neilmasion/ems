ALTER TABLE "staff_users"
ADD COLUMN "reset_token" TEXT,
ADD COLUMN "reset_token_expires_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "staff_users_reset_token_key" ON "staff_users"("reset_token");
