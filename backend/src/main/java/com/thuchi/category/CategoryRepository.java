package com.thuchi.category;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CategoryRepository extends JpaRepository<Category, Long> {

	List<Category> findAllByOrderByTypeAscSortOrderAsc();

	boolean existsByTypeAndNameIgnoreCase(CategoryType type, String name);

	boolean existsByTypeAndNameIgnoreCaseAndIdNot(CategoryType type, String name, Long id);

	@Query("select coalesce(max(c.sortOrder), 0) from Category c where c.type = :type")
	int maxSortOrder(@Param("type") CategoryType type);

	@Query(nativeQuery = true, value = "select count(*) from transactions where category_id = :categoryId")
	long countTransactions(@Param("categoryId") long categoryId);

}
