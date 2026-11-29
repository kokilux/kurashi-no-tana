package com.kurashi.repository;

import com.kurashi.dto.CategoryCount;
import com.kurashi.entity.Item;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ItemRepository extends JpaRepository<Item, Long> {

    List<Item> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Item> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    List<Item> findByUserIdAndCategoryOrderByCreatedAtDesc(Long userId, String category);

    Optional<Item> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    @Query("SELECT DISTINCT i.category FROM Item i WHERE i.userId = :userId ORDER BY i.category ASC")
    List<String> findDistinctCategoriesByUserId(@Param("userId") Long userId);

    @Query("SELECT new com.kurashi.dto.CategoryCount(i.category, COUNT(i)) FROM Item i WHERE i.userId = :userId GROUP BY i.category ORDER BY COUNT(i) DESC")
    List<CategoryCount> findCategoryCountsByUserId(@Param("userId") Long userId, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Item i SET i.usageCount = COALESCE(i.usageCount, 0) + 1, i.updatedAt = :updatedAt WHERE i.id = :id AND i.userId = :userId")
    int incrementUsageCount(@Param("id") Long id, @Param("userId") Long userId, @Param("updatedAt") LocalDateTime updatedAt);
}
