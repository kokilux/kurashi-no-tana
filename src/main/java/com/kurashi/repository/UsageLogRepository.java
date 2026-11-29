package com.kurashi.repository;

import com.kurashi.entity.UsageLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface UsageLogRepository extends JpaRepository<UsageLog, Long> {

    List<UsageLog> findByItemIdAndUserIdOrderByUsedAtDesc(Long itemId, Long userId);

    List<UsageLog> findByUserIdOrderByUsedAtDesc(Long userId);

    long countByItemId(Long itemId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM UsageLog u WHERE u.itemId = :itemId")
    void deleteByItemId(@Param("itemId") Long itemId);
}
