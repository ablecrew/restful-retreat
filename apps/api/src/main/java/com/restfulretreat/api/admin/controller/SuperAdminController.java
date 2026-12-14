package com.restfulretreat.api.admin.controller;

import com.restfulretreat.api.admin.entity.AdminAuditLog;
import com.restfulretreat.api.admin.repository.AdminAuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/super-admin")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class SuperAdminController {
    private final AdminAuditLogRepository auditLogs;
    public SuperAdminController(AdminAuditLogRepository auditLogs) { this.auditLogs = auditLogs; }

    @GetMapping("/audit-logs")
    public Page<AuditEntry> auditLogs(@RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "50") int size) {
        if (page < 0 || size < 1 || size > 100) throw new IllegalArgumentException("Invalid page or size");
        return auditLogs.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")))
                .map(AuditEntry::from);
    }

    public record AuditEntry(java.util.UUID id, String actorEmail, String action, String targetType,
                             java.util.UUID targetId, String details, java.time.OffsetDateTime createdAt) {
        static AuditEntry from(AdminAuditLog log) {
            return new AuditEntry(log.getId(), log.getActorEmail(), log.getAction(),
                    log.getTargetType(), log.getTargetId(), log.getDetails(), log.getCreatedAt());
        }
    }
}
