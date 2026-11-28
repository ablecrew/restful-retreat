package com.restfulretreat.api.payments.repository;

import com.restfulretreat.api.payments.entity.MpesaCallbackInbox;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MpesaCallbackInboxRepository extends JpaRepository<MpesaCallbackInbox, UUID> {
    Optional<MpesaCallbackInbox> findByCheckoutRequestId(String checkoutRequestId);
    List<MpesaCallbackInbox> findTop100ByProcessingStatusInOrderByReceivedAtAsc(List<String> statuses);
}
