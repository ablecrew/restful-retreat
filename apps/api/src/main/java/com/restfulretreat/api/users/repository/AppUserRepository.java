package com.restfulretreat.api.users.repository;

import com.restfulretreat.api.users.entity.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID>, JpaSpecificationExecutor<AppUser> {
    Optional<AppUser> findByEmail(String email);
    boolean existsByEmail(String email);

    @Query("SELECT COUNT(DISTINCT u.id) FROM AppUser u JOIN UserRole ur ON ur.user = u " +
            "WHERE ur.role.name = 'ADMIN' AND u.active = true")
    long countActiveAdmins();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM AppUser u WHERE u.id = :userId")
    Optional<AppUser> findByIdForUpdate(@Param("userId") UUID userId);
}
