package com.kurashi.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kurashi.entity.User;
import com.kurashi.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ItemControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserService userService;

    @Autowired
    private ObjectMapper objectMapper;

    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        alice = userService.register("Alice", "alice@example.com", "password123");
        bob = userService.register("Bob", "bob@example.com", "password123");
    }

    @Test
    void unauthenticatedApiRequestIsRedirectedToLogin() throws Exception {
        mockMvc.perform(get("/api/items"))
                .andExpect(status().is3xxRedirection());
    }

    @Test
    void mutatingApiRequestWithoutCsrfTokenReturnsForbidden() throws Exception {
        mockMvc.perform(post("/api/items")
                        .with(user(alice.getEmail()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"益子焼\",\"category\":\"皿\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void fullItemLifecycle_createLogUsageUpdateAndDeleteUsedItemSucceeds() throws Exception {
        MvcResult createResult = mockMvc.perform(post("/api/items")
                        .with(user(alice.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "信楽焼 プレート",
                                  "category": "丸皿",
                                  "salesLocation": "滋賀県",
                                  "price": 2400,
                                  "maker": "信楽窯",
                                  "memo": "初期メモ"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("信楽焼 プレート"))
                .andExpect(jsonPath("$.usageCount").value(0))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long itemId = createdJson.get("id").asLong();

        // Record usage log
        mockMvc.perform(post("/api/usage-logs")
                        .with(user(alice.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\":" + itemId + ",\"usageScene\":\"夕食\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.usageScene").value("夕食"));

        // Verify usageCount incremented to 1
        mockMvc.perform(get("/api/items/" + itemId)
                        .with(user(alice.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usageCount").value(1));

        // Update item: clear optional memo/salesLocation and set price to 0
        mockMvc.perform(put("/api/items/" + itemId)
                        .with(user(alice.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "信楽焼 大皿",
                                  "category": "大皿",
                                  "salesLocation": null,
                                  "price": 0,
                                  "maker": "信楽窯",
                                  "memo": null
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("信楽焼 大皿"))
                .andExpect(jsonPath("$.price").value(0))
                .andExpect(jsonPath("$.salesLocation").value(nullValue()))
                .andExpect(jsonPath("$.memo").value(nullValue()));

        // Delete item that already has usage_logs (regression check for FK violation)
        mockMvc.perform(delete("/api/items/" + itemId)
                        .with(user(alice.getEmail()))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/items/" + itemId)
                        .with(user(alice.getEmail())))
                .andExpect(status().isNotFound());
    }

    @Test
    void crossUserIsolation_preventsOtherUserFromAccessingModifyingOrDeletingItem() throws Exception {
        MvcResult createResult = mockMvc.perform(post("/api/items")
                        .with(user(alice.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"九谷焼\",\"category\":\"小皿\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        long aliceItemId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/items/" + aliceItemId)
                        .with(user(bob.getEmail())))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/items/" + aliceItemId)
                        .with(user(bob.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"改ざん\",\"category\":\"皿\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/usage-logs")
                        .with(user(bob.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\":" + aliceItemId + ",\"usageScene\":\"朝食\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/items/" + aliceItemId)
                        .with(user(bob.getEmail()))
                        .with(csrf()))
                .andExpect(status().isNotFound());
    }

    @Test
    void validationAndImageEndpointRejectInvalidInputs() throws Exception {
        mockMvc.perform(post("/api/items")
                        .with(user(alice.getEmail()))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"category\":\"皿\",\"price\":-100}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/discovery/recent")
                        .param("limit", "-1")
                        .with(user(alice.getEmail())))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/images/..secret")
                        .with(user(alice.getEmail())))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/images/missing.jpg")
                        .with(user(alice.getEmail())))
                .andExpect(status().isNotFound());
    }
}
