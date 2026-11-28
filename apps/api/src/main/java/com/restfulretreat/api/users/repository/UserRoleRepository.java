package com.restfulretreat.api.users.repository;

import com.restfulretreat.api.users.entity.UserRole;
import com.restfulretreat.api.users.entity.UserRoleId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface UserRoleRepository extends JpaRepository<UserRole, UserRoleId> {
    List<UserRole> findByUser_Id(UUID userId);

    /** Fetch roles for a page of users in one query (avoids per-user N+1 queries). */
    @Query("select ur from UserRole ur join fetch ur.role where ur.user.id in :userIds")
    List<UserRole> findAllByUserIdsWithRole(@Param("userIds") Collection<UUID> userIds);
    boolean existsByUser_IdAndRole_Name(UUID userId, String roleName);
    long countByRole_Name(String roleName);
    long deleteByUser_IdAndRole_Name(UUID userId, String roleName);
}
