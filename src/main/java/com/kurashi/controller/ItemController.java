package com.kurashi.controller;

import com.kurashi.dto.ItemCreateRequest;
import com.kurashi.dto.ItemResponse;
import com.kurashi.dto.ItemUpdateRequest;
import com.kurashi.entity.Item;
import com.kurashi.exception.ResourceNotFoundException;
import com.kurashi.service.CurrentUserService;
import com.kurashi.service.ItemService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/items")
@RequiredArgsConstructor
public class ItemController {

    private final ItemService itemService;
    private final CurrentUserService currentUserService;

    @GetMapping
    public List<ItemResponse> list() {
        Long userId = currentUserService.getCurrentUserId();
        return itemService.getUserItems(userId).stream()
                .map(ItemResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @GetMapping("/category/{category}")
    public List<ItemResponse> byCategory(@PathVariable String category) {
        Long userId = currentUserService.getCurrentUserId();
        return itemService.getItemsByCategory(userId, category).stream()
                .map(ItemResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @GetMapping("/categories")
    public List<String> categories() {
        Long userId = currentUserService.getCurrentUserId();
        return itemService.getItemCategories(userId);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ItemResponse> detail(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        return itemService.getUserItemById(userId, id)
                .map(item -> ResponseEntity.ok(ItemResponse.fromEntity(item)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<ItemResponse> create(@Valid @RequestBody ItemCreateRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        Item item = itemService.createItem(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ItemResponse.fromEntity(item));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ItemResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody ItemUpdateRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        Item item = itemService.updateItem(userId, id, request);
        return ResponseEntity.ok(ItemResponse.fromEntity(item));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        itemService.deleteItem(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/upload-image")
    public ResponseEntity<Map<String, String>> uploadNewImage(
            @RequestParam("file") MultipartFile file) {
        return saveUploadedFile(file);
    }

    @PostMapping("/{id}/upload-image")
    public ResponseEntity<Map<String, String>> uploadImage(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        if (id != null && id > 0) {
            Long userId = currentUserService.getCurrentUserId();
            if (!itemService.existsUserItem(userId, id)) {
                throw new ResourceNotFoundException("Item not found: " + id);
            }
        }
        return saveUploadedFile(file);
    }

    private ResponseEntity<Map<String, String>> saveUploadedFile(MultipartFile file) {
        try {
            String photoUrl = itemService.saveImage(file);
            return ResponseEntity.ok(Map.of("photoUrl", photoUrl));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "ファイルの保存に失敗しました"));
        }
    }
}
