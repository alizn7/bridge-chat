ALTER TABLE "User"
    ADD COLUMN "avatar" TEXT,
    ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "lastSeenAt" TIMESTAMP(3);

ALTER TABLE "Conversation"
    ADD COLUMN "avatar" TEXT,
    ADD COLUMN "directKey" TEXT,
    ADD COLUMN "pinnedMessageId" INTEGER,
    ADD COLUMN "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "Message"
    ADD COLUMN "clientId" TEXT,
    ADD COLUMN "replyToId" INTEGER,
    ADD COLUMN "editedAt" TIMESTAMP(3),
    ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE TABLE "Membership" (
    "conversationId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "lastReadId" INTEGER NOT NULL DEFAULT 0,
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Membership_pkey" PRIMARY KEY ("conversationId", "userId")
);

CREATE TABLE "Reaction" (
    "messageId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reaction_pkey" PRIMARY KEY ("messageId", "userId", "emoji")
);

CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "duration" INTEGER,
    "uploaderId" INTEGER NOT NULL,
    "messageId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- Existing members keep their chats, with everything already sent marked as read.
INSERT INTO "Membership" ("conversationId", "userId", "lastReadId")
SELECT p."A", p."B", COALESCE((SELECT MAX(m."id") FROM "Message" m WHERE m."conversationId" = p."A"), 0)
FROM "_ConversationParticipants" p;

-- The audit log knows who created each group; otherwise the earliest account owns it.
UPDATE "Membership" ms SET "role" = 'OWNER'
FROM "Conversation" c
WHERE c."id" = ms."conversationId" AND c."isGroup"
  AND ms."userId" = COALESCE(
    (SELECT l."userId" FROM "Log" l
      JOIN "Membership" x ON x."userId" = l."userId" AND x."conversationId" = c."id"
      WHERE l."action" = 'GROUP_CREATED' AND POSITION(c."inviteLink" IN l."meta") > 0
      ORDER BY l."id" LIMIT 1),
    (SELECT MIN(x."userId") FROM "Membership" x WHERE x."conversationId" = c."id"));

UPDATE "Conversation" c SET "lastMessageAt" = COALESCE(
    (SELECT MAX(m."createdAt") FROM "Message" m WHERE m."conversationId" = c."id"), c."createdAt");

-- Only the first direct chat of each pair gets the key, so older duplicates stay readable.
UPDATE "Conversation" c SET "directKey" = k."key"
FROM (
    SELECT DISTINCT ON (t."key") t."key", t."id" FROM (
        SELECT c2."id", MIN(ms."userId") || ':' || MAX(ms."userId") AS "key"
        FROM "Conversation" c2 JOIN "Membership" ms ON ms."conversationId" = c2."id"
        WHERE NOT c2."isGroup" GROUP BY c2."id" HAVING COUNT(*) = 2
    ) t ORDER BY t."key", t."id"
) k WHERE k."id" = c."id";

DROP TABLE "_ConversationParticipants";

CREATE UNIQUE INDEX "Conversation_directKey_key" ON "Conversation"("directKey");
CREATE UNIQUE INDEX "Message_senderId_clientId_key" ON "Message"("senderId", "clientId");
CREATE INDEX "Message_conversationId_id_idx" ON "Message"("conversationId", "id");
CREATE INDEX "Message_createdAt_idx" ON "Message"("createdAt");
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");
CREATE UNIQUE INDEX "Attachment_messageId_key" ON "Attachment"("messageId");
CREATE INDEX "Log_createdAt_idx" ON "Log"("createdAt");
CREATE INDEX "Log_action_idx" ON "Log"("action");

ALTER TABLE "InviteCode" DROP CONSTRAINT "InviteCode_createdBy_fkey";
ALTER TABLE "InviteCode" ADD CONSTRAINT "InviteCode_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" DROP CONSTRAINT "Message_senderId_fkey";
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" DROP CONSTRAINT "Message_conversationId_fkey";
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_pinnedMessageId_fkey" FOREIGN KEY ("pinnedMessageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reaction" ADD CONSTRAINT "Reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reaction" ADD CONSTRAINT "Reaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
