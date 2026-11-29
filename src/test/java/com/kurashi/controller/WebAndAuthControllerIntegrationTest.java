package com.kurashi.controller;

import com.kurashi.dto.ItemCreateRequest;
import com.kurashi.entity.Item;
import com.kurashi.entity.User;
import com.kurashi.service.ItemService;
import com.kurashi.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.flash;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.model;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class WebAndAuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserService userService;

    @Autowired
    private ItemService itemService;

    @Test
    void loginAndRegisterPagesRenderWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/login"))
                .andExpect(status().isOk())
                .andExpect(view().name("login"));

        mockMvc.perform(get("/register"))
                .andExpect(status().isOk())
                .andExpect(view().name("register"));
    }

    @Test
    void registerEnforcesValidationAndPreventsCaseInsensitiveDuplicateEmails() throws Exception {
        // Password shorter than 8 chars rejected server-side
        mockMvc.perform(post("/register")
                        .with(csrf())
                        .param("name", "テスト太郎")
                        .param("email", "newuser@example.com")
                        .param("password", "short"))
                .andExpect(status().isOk())
                .andExpect(view().name("register"))
                .andExpect(model().attributeExists("error"));

        // Valid registration redirects to /login
        mockMvc.perform(post("/register")
                        .with(csrf())
                        .param("name", "テスト太郎")
                        .param("email", "newuser@example.com")
                        .param("password", "password123"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login"))
                .andExpect(flash().attribute("registered", true));

        // Duplicate registration with uppercase email rejected
        mockMvc.perform(post("/register")
                        .with(csrf())
                        .param("name", "別ユーザー")
                        .param("email", "NEWUSER@EXAMPLE.COM")
                        .param("password", "password123"))
                .andExpect(status().isOk())
                .andExpect(view().name("register"))
                .andExpect(model().attributeExists("error"));
    }

    @Test
    void authenticatedPagesRenderZeroYenPriceGalleryHandlerAndCustomCategories() throws Exception {
        User owner = userService.register("陶芸好き", "pottery@example.com", "password123");

        ItemCreateRequest req = new ItemCreateRequest();
        req.setName("萩焼 湯呑");
        req.setCategory("湯呑");
        req.setPrice(0);
        req.setPhotoUrls(List.of("/images/a.jpg", "/images/b.jpg"));
        Item created = itemService.createItem(owner.getId(), req);

        mockMvc.perform(get("/")
                        .with(user(owner.getEmail())))
                .andExpect(status().isOk())
                .andExpect(view().name("home"))
                .andExpect(content().string(containsString("萩焼 湯呑")))
                .andExpect(content().string(containsString("ログアウト")));

        mockMvc.perform(get("/items/" + created.getId())
                        .with(user(owner.getEmail())))
                .andExpect(status().isOk())
                .andExpect(view().name("item-detail"))
                .andExpect(content().string(containsString("0円")))
                .andExpect(content().string(containsString("onclick=\"showImage(this.src)\"")));

        mockMvc.perform(get("/items/" + created.getId() + "/edit")
                        .with(user(owner.getEmail())))
                .andExpect(status().isOk())
                .andExpect(view().name("item-edit"))
                .andExpect(model().attribute("categories", hasItem("湯呑")));

        mockMvc.perform(get("/discovery")
                        .with(user(owner.getEmail())))
                .andExpect(status().isOk())
                .andExpect(view().name("discovery"));
    }
}
