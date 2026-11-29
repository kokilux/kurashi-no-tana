package com.kurashi.service;

import com.kurashi.dto.UsageLogCreateRequest;
import com.kurashi.entity.UsageLog;
import com.kurashi.repository.UsageLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsageLogService {

    private final UsageLogRepository usageLogRepository;
    private final ItemService itemService;

    public List<UsageLog> getItemUsageLogs(Long userId, Long itemId) {
        return usageLogRepository.findByItemIdAndUserIdOrderByUsedAtDesc(itemId, userId);
    }

    public List<UsageLog> getUserUsageLogs(Long userId) {
        return usageLogRepository.findByUserIdOrderByUsedAtDesc(userId);
    }

    @Transactional
    public UsageLog createUsageLog(Long userId, UsageLogCreateRequest request) {
        String scene = request.getUsageScene();
        if (scene != null) {
            scene = scene.trim();
            if (scene.isEmpty()) {
                scene = null;
            }
        }

        // Atomically verifies ownership and increments usage_count in one SQL UPDATE
        itemService.incrementUsageCount(userId, request.getItemId());

        UsageLog log = UsageLog.builder()
                .itemId(request.getItemId())
                .userId(userId)
                .usageScene(scene)
                .build();

        return usageLogRepository.save(log);
    }
}
