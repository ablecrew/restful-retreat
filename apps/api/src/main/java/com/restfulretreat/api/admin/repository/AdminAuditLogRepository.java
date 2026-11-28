package com.restfulretreat.api.admin.repository;

import com.restfulretreat.api.admin.entity.AdminAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLog, UUID> {}
