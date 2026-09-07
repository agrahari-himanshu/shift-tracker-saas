-- CreateEnum: CompanyMembershipRole
CREATE TYPE "CompanyMembershipRole" AS ENUM ('OWNER');

-- CreateEnum: PlanStatus
CREATE TYPE "PlanStatus" AS ENUM ('ACTIVE', 'NONE');

-- CreateEnum: CompanyStatus
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum: InviteRole
CREATE TYPE "InviteRole" AS ENUM ('OWNER', 'MANAGER');

-- CreateEnum: ShiftSource
CREATE TYPE "ShiftSource" AS ENUM ('MANUAL', 'AI_GENERATED');

-- CreateEnum: PolicyScope
CREATE TYPE "PolicyScope" AS ENUM ('COMPANY', 'RESTAURANT');

-- CreateEnum: RoundingDirection
CREATE TYPE "RoundingDirection" AS ENUM ('NEAREST', 'UP', 'DOWN');

-- CreateTable: User
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable: RefreshToken
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Company
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "planStatus" "PlanStatus" NOT NULL DEFAULT 'NONE',
    "ownerUserId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable: CompanyMembership
CREATE TABLE "CompanyMembership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "role" "CompanyMembershipRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Restaurant
CREATE TABLE "Restaurant" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "deviceAuthRequired" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable: RestaurantManager
CREATE TABLE "RestaurantManager" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RestaurantManager_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Staff
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pinHash" TEXT NOT NULL,
    "weeklyHourCap" DECIMAL(6,2),
    "employmentDetails" JSONB,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Shift
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "source" "ShiftSource" NOT NULL DEFAULT 'MANUAL',
    "draftBatchId" TEXT,
    "publishedAt" TIMESTAMP(3),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable: TimeLog
CREATE TABLE "TimeLog" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "clockInAt" TIMESTAMP(3) NOT NULL,
    "clockOutAt" TIMESTAMP(3),
    "breakStartAt" TIMESTAMP(3),
    "breakEndAt" TIMESTAMP(3),
    "breakMinutes" INTEGER,
    "paidMinutes" INTEGER,
    "adjustmentPolicySnapshot" JSONB,
    "deviceId" TEXT,
    "abandonedAlertSentAt" TIMESTAMP(3),
    "autoClosedAt" TIMESTAMP(3),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Device
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "currentTokenId" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable: DeviceEnrollmentCode
CREATE TABLE "DeviceEnrollmentCode" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceEnrollmentCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Invite
CREATE TABLE "Invite" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "restaurantId" TEXT,
    "invitedEmail" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "role" "InviteRole" NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invite_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AuditLog
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "restaurantId" TEXT,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Feature
CREATE TABLE "Feature" (
    "key" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "defaultEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feature_pkey" PRIMARY KEY ("key")
);

-- CreateTable: CompanyFeatureFlag
CREATE TABLE "CompanyFeatureFlag" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyFeatureFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable: PayrollAdjustmentPolicy
CREATE TABLE "PayrollAdjustmentPolicy" (
    "id" TEXT NOT NULL,
    "scope" "PolicyScope" NOT NULL,
    "companyId" TEXT NOT NULL,
    "restaurantId" TEXT,
    "roundingIncrementMinutes" INTEGER NOT NULL DEFAULT 0,
    "roundingDirection" "RoundingDirection" NOT NULL DEFAULT 'NEAREST',
    "gracePeriodMinutes" INTEGER NOT NULL DEFAULT 0,
    "autoDeductBreakMinutes" INTEGER NOT NULL DEFAULT 0,
    "autoDeductBreakThresholdMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollAdjustmentPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");
CREATE INDEX "Company_slug_idx" ON "Company"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyMembership_userId_companyId_key" ON "CompanyMembership"("userId", "companyId");
CREATE INDEX "CompanyMembership_companyId_idx" ON "CompanyMembership"("companyId");

-- CreateIndex
CREATE INDEX "Restaurant_companyId_idx" ON "Restaurant"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantManager_userId_restaurantId_key" ON "RestaurantManager"("userId", "restaurantId");
CREATE INDEX "RestaurantManager_restaurantId_idx" ON "RestaurantManager"("restaurantId");
CREATE INDEX "RestaurantManager_companyId_idx" ON "RestaurantManager"("companyId");

-- CreateIndex
CREATE INDEX "Staff_companyId_idx" ON "Staff"("companyId");
CREATE INDEX "Staff_restaurantId_idx" ON "Staff"("restaurantId");
CREATE UNIQUE INDEX "Staff_restaurantId_pinHash_key" ON "Staff"("restaurantId", "pinHash");

-- CreateIndex
CREATE INDEX "Shift_companyId_idx" ON "Shift"("companyId");
CREATE INDEX "Shift_restaurantId_startTime_idx" ON "Shift"("restaurantId", "startTime");
CREATE INDEX "Shift_staffId_startTime_idx" ON "Shift"("staffId", "startTime");
CREATE INDEX "Shift_draftBatchId_idx" ON "Shift"("draftBatchId");

-- CreateIndex
CREATE INDEX "TimeLog_companyId_idx" ON "TimeLog"("companyId");
CREATE INDEX "TimeLog_restaurantId_clockInAt_idx" ON "TimeLog"("restaurantId", "clockInAt");
CREATE INDEX "TimeLog_staffId_clockInAt_idx" ON "TimeLog"("staffId", "clockInAt");

-- CreateIndex
CREATE UNIQUE INDEX "Device_currentTokenId_key" ON "Device"("currentTokenId");
CREATE INDEX "Device_companyId_idx" ON "Device"("companyId");
CREATE INDEX "Device_restaurantId_idx" ON "Device"("restaurantId");

-- CreateIndex
CREATE INDEX "DeviceEnrollmentCode_companyId_idx" ON "DeviceEnrollmentCode"("companyId");

-- CreateIndex
CREATE INDEX "Invite_companyId_idx" ON "Invite"("companyId");
CREATE INDEX "Invite_invitedEmail_idx" ON "Invite"("invitedEmail");
CREATE UNIQUE INDEX "Invite_tokenHash_key" ON "Invite"("tokenHash");

-- CreateIndex
CREATE INDEX "AuditLog_companyId_createdAt_idx" ON "AuditLog"("companyId", "createdAt");
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
CREATE INDEX "AuditLog_restaurantId_createdAt_idx" ON "AuditLog"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "CompanyFeatureFlag_companyId_idx" ON "CompanyFeatureFlag"("companyId");
CREATE UNIQUE INDEX "CompanyFeatureFlag_companyId_featureKey_key" ON "CompanyFeatureFlag"("companyId", "featureKey");

-- CreateIndex
CREATE INDEX "PayrollAdjustmentPolicy_companyId_idx" ON "PayrollAdjustmentPolicy"("companyId");
CREATE INDEX "PayrollAdjustmentPolicy_restaurantId_idx" ON "PayrollAdjustmentPolicy"("restaurantId");

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Restaurant" ADD CONSTRAINT "Restaurant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantManager" ADD CONSTRAINT "RestaurantManager_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RestaurantManager" ADD CONSTRAINT "RestaurantManager_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Staff" ADD CONSTRAINT "Staff_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceEnrollmentCode" ADD CONSTRAINT "DeviceEnrollmentCode_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyFeatureFlag" ADD CONSTRAINT "CompanyFeatureFlag_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyFeatureFlag" ADD CONSTRAINT "CompanyFeatureFlag_featureKey_fkey" FOREIGN KEY ("featureKey") REFERENCES "Feature"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyFeatureFlag" ADD CONSTRAINT "CompanyFeatureFlag_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollAdjustmentPolicy" ADD CONSTRAINT "PayrollAdjustmentPolicy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollAdjustmentPolicy" ADD CONSTRAINT "PayrollAdjustmentPolicy_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Hand-edited partial unique indexes (TDD §3 lines 381-395)
-- PayrollAdjustmentPolicy: one COMPANY-scope row per company, one RESTAURANT-scope row per restaurant
CREATE UNIQUE INDEX uniq_company_scope_policy ON "PayrollAdjustmentPolicy" ("companyId") WHERE scope = 'COMPANY';
CREATE UNIQUE INDEX uniq_restaurant_scope_policy ON "PayrollAdjustmentPolicy" ("restaurantId") WHERE scope = 'RESTAURANT';

-- DeviceEnrollmentCode: a code value must be unique per restaurant only while unconsumed
-- a plain unique constraint would permanently retire a value the first time it's used
CREATE UNIQUE INDEX uniq_active_enrollment_code ON "DeviceEnrollmentCode" ("restaurantId", "code") WHERE "consumedAt" IS NULL;

-- TimeLog: at most one OPEN TimeLog per staff member
-- without this, two concurrent clock-in requests for the same staff could each create
-- their own open TimeLog, silently double-paying that time once both later close
CREATE UNIQUE INDEX uniq_one_open_timelog_per_staff ON "TimeLog" ("staffId") WHERE "clockOutAt" IS NULL;
