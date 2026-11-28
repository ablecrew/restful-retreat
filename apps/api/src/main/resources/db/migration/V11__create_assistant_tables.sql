-- Persist assistant conversations, messages, and administrator-managed knowledge.
CREATE TABLE assistant_conversations (
                                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                         user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
                                         title VARCHAR(150) NOT NULL DEFAULT 'New conversation',
                                         created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                         updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_assistant_conversations_user_updated
    ON assistant_conversations(user_id, updated_at DESC);

CREATE TABLE assistant_messages (
                                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                    conversation_id UUID NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
                                    role VARCHAR(20) NOT NULL,
                                    content TEXT NOT NULL,
                                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                    CONSTRAINT chk_assistant_message_role CHECK (role IN ('USER', 'ASSISTANT'))
);
CREATE INDEX idx_assistant_messages_conversation_created
    ON assistant_messages(conversation_id, created_at ASC);

CREATE TABLE assistant_knowledge_entries (
                                             id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                             title VARCHAR(200) NOT NULL,
                                             content TEXT NOT NULL,
                                             category VARCHAR(100) NOT NULL DEFAULT 'GENERAL',
                                             active BOOLEAN NOT NULL DEFAULT TRUE,
                                             created_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
                                             created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                             updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_assistant_knowledge_active_updated
    ON assistant_knowledge_entries(active, updated_at DESC);
