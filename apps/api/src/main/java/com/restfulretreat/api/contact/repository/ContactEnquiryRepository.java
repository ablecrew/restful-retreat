package com.restfulretreat.api.contact.repository;

import com.restfulretreat.api.contact.entity.ContactEnquiry;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface ContactEnquiryRepository extends JpaRepository<ContactEnquiry, UUID> {}
