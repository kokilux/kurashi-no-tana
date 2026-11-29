package com.kurashi.service;

import com.kurashi.dto.UsageLogCreateRequest;
import com.kurashi.entity.UsageLog;
import com.kurashi.exception.ResourceNotFoundException;
import com.kurashi.repository.UsageLogRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UsageLogServiceTest {

    @Mock
    private UsageLogRepository usageLogRepository;

    @Mock
    private ItemService itemService;

    @InjectMocks
    private UsageLogService usageLogService;

    @Test
    void createUsageLog_incrementsItemUsageAndSavesTrimmedScene() {
        UsageLogCreateRequest request = new UsageLogCreateRequest();
        request.setItemId(12L);
        request.setUsageScene("  夕食  ");

        when(usageLogRepository.save(any(UsageLog.class))).thenAnswer(inv -> {
            UsageLog saved = inv.getArgument(0);
            saved.setId(100L);
            return saved;
        });

        UsageLog result = usageLogService.createUsageLog(3L, request);

        verify(itemService).incrementUsageCount(3L, 12L);
        assertThat(result.getId()).isEqualTo(100L);
        assertThat(result.getItemId()).isEqualTo(12L);
        assertThat(result.getUserId()).isEqualTo(3L);
        assertThat(result.getUsageScene()).isEqualTo("夕食");
    }

    @Test
    void createUsageLog_doesNotSaveLogWhenItemDoesNotBelongToUser() {
        UsageLogCreateRequest request = new UsageLogCreateRequest();
        request.setItemId(99L);
        request.setUsageScene("朝食");

        doThrow(new ResourceNotFoundException("Item not found: 99"))
                .when(itemService).incrementUsageCount(3L, 99L);

        assertThatThrownBy(() -> usageLogService.createUsageLog(3L, request))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(usageLogRepository, never()).save(any());
    }
}
