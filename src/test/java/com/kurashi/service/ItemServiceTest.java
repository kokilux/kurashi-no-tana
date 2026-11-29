package com.kurashi.service;

import com.kurashi.dto.ItemCreateRequest;
import com.kurashi.dto.ItemUpdateRequest;
import com.kurashi.entity.Item;
import com.kurashi.exception.BadRequestException;
import com.kurashi.exception.ResourceNotFoundException;
import com.kurashi.repository.ItemRepository;
import com.kurashi.repository.UsageLogRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ItemServiceTest {

    @Mock
    private ItemRepository itemRepository;

    @Mock
    private UsageLogRepository usageLogRepository;

    @InjectMocks
    private ItemService itemService;

    @TempDir
    Path tempDir;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(itemService, "uploadDir", tempDir.toString());
    }

    @Test
    void createItem_savesTrimmedFieldsAndSerializesPhotoUrls() {
        ItemCreateRequest request = new ItemCreateRequest();
        request.setName("  波佐見焼 マグ  ");
        request.setCategory("  カップ  ");
        request.setSalesLocation(" 長崎県 ");
        request.setPrice(1800);
        request.setMaker("   ");
        request.setMemo("");
        request.setPhotoUrls(List.of("/images/sample.jpg"));

        when(itemRepository.save(any(Item.class))).thenAnswer(inv -> {
            Item saved = inv.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        Item result = itemService.createItem(1L, request);

        assertThat(result.getId()).isEqualTo(10L);
        assertThat(result.getUserId()).isEqualTo(1L);
        assertThat(result.getName()).isEqualTo("波佐見焼 マグ");
        assertThat(result.getCategory()).isEqualTo("カップ");
        assertThat(result.getSalesLocation()).isEqualTo("長崎県");
        assertThat(result.getPrice()).isEqualTo(1800);
        assertThat(result.getMaker()).isNull();
        assertThat(result.getMemo()).isNull();
        assertThat(result.getPhotoUrls()).isEqualTo("[\"/images/sample.jpg\"]");
        assertThat(result.getUsageCount()).isZero();
    }

    @Test
    void updateItem_allowsClearingOptionalFieldsAndPreservesPhotosWhenNull() {
        Item existing = Item.builder()
                .id(5L)
                .userId(1L)
                .name("有田焼")
                .category("小皿")
                .salesLocation("佐賀県")
                .price(2000)
                .maker("青花堂")
                .memo("お気に入り")
                .photoUrls("[\"/images/keep.jpg\"]")
                .usageCount(3)
                .build();

        when(itemRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(existing));
        when(itemRepository.save(any(Item.class))).thenAnswer(inv -> inv.getArgument(0));

        ItemUpdateRequest update = new ItemUpdateRequest();
        update.setName("有田焼 角皿");
        update.setCategory("角皿");
        update.setSalesLocation("");
        update.setPrice(null);
        update.setMaker(null);
        update.setMemo("   ");
        update.setPhotoUrls(null);

        Item updated = itemService.updateItem(1L, 5L, update);

        assertThat(updated.getName()).isEqualTo("有田焼 角皿");
        assertThat(updated.getCategory()).isEqualTo("角皿");
        assertThat(updated.getSalesLocation()).isNull();
        assertThat(updated.getPrice()).isNull();
        assertThat(updated.getMaker()).isNull();
        assertThat(updated.getMemo()).isNull();
        assertThat(updated.getPhotoUrls()).isEqualTo("[\"/images/keep.jpg\"]");
    }

    @Test
    void updateItem_throwsNotFoundWhenOwnedByDifferentUser() {
        when(itemRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        ItemUpdateRequest update = new ItemUpdateRequest();
        update.setName("テスト");
        update.setCategory("皿");

        assertThatThrownBy(() -> itemService.updateItem(1L, 99L, update))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void deleteItem_deletesUsageLogsItemAndUploadedFile() throws IOException {
        Path uploadedFile = tempDir.resolve("photo-1.jpg");
        Files.writeString(uploadedFile, "fake-image-bytes", StandardCharsets.UTF_8);

        Item existing = Item.builder()
                .id(7L)
                .userId(1L)
                .name("備前焼")
                .category("ぐい呑み")
                .photoUrls("[\"/images/photo-1.jpg\"]")
                .build();

        when(itemRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(existing));

        itemService.deleteItem(1L, 7L);

        verify(usageLogRepository).deleteByItemId(7L);
        verify(itemRepository).delete(existing);
        assertThat(Files.exists(uploadedFile)).isFalse();
    }

    @Test
    void incrementUsageCount_throwsNotFoundWhenZeroRowsUpdated() {
        when(itemRepository.incrementUsageCount(eq(42L), eq(1L), any(LocalDateTime.class))).thenReturn(0);

        assertThatThrownBy(() -> itemService.incrementUsageCount(1L, 42L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void saveImage_supportsExtensionlessFilenameAndRejectsInvalidUploads() throws IOException {
        MockMultipartFile extensionlessPng = new MockMultipartFile(
                "file",
                "clipboard-blob",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        String savedUrl = itemService.saveImage(extensionlessPng);
        assertThat(savedUrl).startsWith("/images/").endsWith(".png");
        assertThat(Files.exists(tempDir.resolve(savedUrl.substring("/images/".length())))).isTrue();

        MockMultipartFile svgUpload = new MockMultipartFile(
                "file",
                "xss.svg",
                "image/svg+xml",
                "<svg onload=alert(1)>".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> itemService.saveImage(svgUpload))
                .isInstanceOf(BadRequestException.class);

        MockMultipartFile disguisedHtml = new MockMultipartFile(
                "file",
                "evil.html",
                "image/jpeg",
                "<html></html>".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> itemService.saveImage(disguisedHtml))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void deleteImage_rejectsPathTraversal() {
        assertThatThrownBy(() -> itemService.deleteImage("/images/../secret.txt"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void getRecentItems_validatesPositiveLimitAndCapsMaxPageSize() {
        assertThatThrownBy(() -> itemService.getRecentItems(1L, 0))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> itemService.getRecentItems(1L, -5))
                .isInstanceOf(BadRequestException.class);

        when(itemRepository.findByUserIdOrderByCreatedAtDesc(eq(1L), any())).thenReturn(List.of());
        itemService.getRecentItems(1L, 500);

        ArgumentCaptor<PageRequest> pageableCaptor = ArgumentCaptor.forClass(PageRequest.class);
        verify(itemRepository).findByUserIdOrderByCreatedAtDesc(eq(1L), pageableCaptor.capture());
        assertThat(pageableCaptor.getValue().getPageSize()).isEqualTo(100);
    }
}
