package com.kurashi.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kurashi.dto.CategoryCount;
import com.kurashi.dto.ItemCreateRequest;
import com.kurashi.dto.ItemResponse;
import com.kurashi.dto.ItemUpdateRequest;
import com.kurashi.entity.Item;
import com.kurashi.exception.BadRequestException;
import com.kurashi.exception.ResourceNotFoundException;
import com.kurashi.repository.ItemRepository;
import com.kurashi.repository.UsageLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ItemService {

    private static final long MAX_IMAGE_SIZE_BYTES = 10L * 1024 * 1024;
    private static final int MAX_QUERY_LIMIT = 100;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp");
    private static final Map<String, String> CONTENT_TYPE_TO_EXTENSION = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/gif", ".gif",
            "image/webp", ".webp"
    );

    private final ItemRepository itemRepository;
    private final UsageLogRepository usageLogRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${file.upload.dir}")
    private String uploadDir;

    public List<Item> getUserItems(Long userId) {
        return itemRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<Item> getItemsByCategory(Long userId, String category) {
        return itemRepository.findByUserIdAndCategoryOrderByCreatedAtDesc(userId, category);
    }

    public List<String> getItemCategories(Long userId) {
        return itemRepository.findDistinctCategoriesByUserId(userId);
    }

    public Optional<Item> getUserItemById(Long userId, Long id) {
        return itemRepository.findByIdAndUserId(id, userId);
    }

    public boolean existsUserItem(Long userId, Long id) {
        return itemRepository.existsByIdAndUserId(id, userId);
    }

    @Transactional
    public Item createItem(Long userId, ItemCreateRequest request) {
        String photoUrlsJson = null;
        if (request.getPhotoUrls() != null && !request.getPhotoUrls().isEmpty()) {
            photoUrlsJson = serializePhotoUrls(request.getPhotoUrls());
        }

        Item item = Item.builder()
                .userId(userId)
                .name(request.getName().trim())
                .category(request.getCategory().trim())
                .salesLocation(normalizeBlankToNull(request.getSalesLocation()))
                .price(request.getPrice())
                .maker(normalizeBlankToNull(request.getMaker()))
                .memo(normalizeBlankToNull(request.getMemo()))
                .photoUrls(photoUrlsJson)
                .usageCount(0)
                .build();

        return itemRepository.save(item);
    }

    @Transactional
    public Item updateItem(Long userId, Long id, ItemUpdateRequest request) {
        Item item = itemRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Item not found: " + id));

        item.setName(request.getName().trim());
        item.setCategory(request.getCategory().trim());
        item.setSalesLocation(normalizeBlankToNull(request.getSalesLocation()));
        item.setPrice(request.getPrice());
        item.setMaker(normalizeBlankToNull(request.getMaker()));
        item.setMemo(normalizeBlankToNull(request.getMemo()));

        if (request.getPhotoUrls() != null) {
            item.setPhotoUrls(serializePhotoUrls(request.getPhotoUrls()));
        }

        return itemRepository.save(item);
    }

    @Transactional
    public void deleteItem(Long userId, Long id) {
        Item item = itemRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Item not found: " + id));

        List<String> photoUrls = ItemResponse.parsePhotoUrls(item.getPhotoUrls());

        usageLogRepository.deleteByItemId(id);
        itemRepository.delete(item);

        for (String photoUrl : photoUrls) {
            try {
                deleteImage(photoUrl);
            } catch (Exception ignored) {
                // Keep DB deletion successful even if an old image file is already missing
            }
        }
    }

    public String saveImage(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("画像ファイルが選択されていません");
        }
        if (file.getSize() > MAX_IMAGE_SIZE_BYTES) {
            throw new BadRequestException("ファイルサイズは10MB以下にしてください");
        }

        String rawContentType = file.getContentType();
        String contentType = rawContentType != null ? rawContentType.toLowerCase(Locale.ROOT) : "";
        if (!CONTENT_TYPE_TO_EXTENSION.containsKey(contentType)) {
            throw new BadRequestException("対応していない画像形式です（JPG, PNG, GIF, WebPのみ対応）");
        }

        String extension = resolveValidatedExtension(file.getOriginalFilename(), contentType);

        Path uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(uploadRoot);

        String filename = UUID.randomUUID() + extension;
        Path filepath = uploadRoot.resolve(filename).normalize();
        if (!filepath.startsWith(uploadRoot)) {
            throw new BadRequestException("不正なファイルパスです");
        }

        Files.write(filepath, file.getBytes());
        return "/images/" + filename;
    }

    public void deleteImage(String photoUrl) throws IOException {
        if (photoUrl == null || !photoUrl.startsWith("/images/")) {
            return;
        }

        String filename = photoUrl.substring("/images/".length());
        if (filename.isBlank() || filename.contains("/") || filename.contains("\\") || filename.contains("..")) {
            throw new BadRequestException("不正な画像パスです");
        }

        Path uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path filepath = uploadRoot.resolve(filename).normalize();
        if (!filepath.startsWith(uploadRoot)) {
            throw new BadRequestException("不正な画像パスです");
        }

        Files.deleteIfExists(filepath);
    }

    @Transactional
    public void incrementUsageCount(Long userId, Long itemId) {
        int updated = itemRepository.incrementUsageCount(itemId, userId, LocalDateTime.now());
        if (updated == 0) {
            throw new ResourceNotFoundException("Item not found: " + itemId);
        }
    }

    public List<Item> getRecentItems(Long userId, int limit) {
        int safeLimit = validateAndClampLimit(limit);
        return itemRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, safeLimit));
    }

    public List<CategoryCount> getPopularCategories(Long userId, int limit) {
        int safeLimit = validateAndClampLimit(limit);
        return itemRepository.findCategoryCountsByUserId(userId, PageRequest.of(0, safeLimit));
    }

    private int validateAndClampLimit(int limit) {
        if (limit <= 0) {
            throw new BadRequestException("limitは1以上で指定してください");
        }
        return Math.min(limit, MAX_QUERY_LIMIT);
    }

    private String resolveValidatedExtension(String originalFilename, String contentType) {
        if (originalFilename != null && !originalFilename.isBlank()) {
            String normalized = originalFilename.replace('\\', '/');
            String baseName = normalized.substring(normalized.lastIndexOf('/') + 1);
            int dotIndex = baseName.lastIndexOf('.');
            if (dotIndex > 0 && dotIndex < baseName.length() - 1) {
                String ext = baseName.substring(dotIndex).toLowerCase(Locale.ROOT);
                if (!ALLOWED_EXTENSIONS.contains(ext)) {
                    throw new BadRequestException("対応していないファイル拡張子です");
                }
                return ext;
            }
        }
        return CONTENT_TYPE_TO_EXTENSION.get(contentType);
    }

    private String serializePhotoUrls(List<String> photoUrls) {
        try {
            return objectMapper.writeValueAsString(photoUrls);
        } catch (Exception e) {
            throw new IllegalStateException("画像URLのシリアライズに失敗しました", e);
        }
    }

    private String normalizeBlankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
